import { jest } from '@jest/globals';
import {
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';

describe('Admin Account Creation', () => {
  const admin = {
    id: 'admin1',
    role: Role.ADMIN,
    isSuspended: false,
  };

  const dto = {
    username: 'newadmin',
    email: 'newadmin@example.com',
    password: 'TestPassword123',
    displayName: 'New Admin',
    role: Role.ADMIN,
  };

  const tx = {
    user: {
      findUnique: jest.fn<() => Promise<any>>(),
      findFirst: jest.fn<() => Promise<any>>(),
      create: jest.fn<(args: any) => Promise<any>>(),
    },
  };

  const prisma = {
    user: {
      findUnique: jest.fn<() => Promise<any>>(),
    },
    $transaction: jest.fn(
      async (callback: (client: typeof tx) => Promise<any>) =>
        callback(tx),
    ),
  };

  let service: AdminService;

  beforeEach(() => {
    jest.resetAllMocks();

    prisma.$transaction.mockImplementation(
      async (callback) => callback(tx),
    );

    prisma.user.findUnique.mockResolvedValue(admin);
    tx.user.findUnique.mockResolvedValue(admin);
    tx.user.findFirst.mockResolvedValue(null);

    tx.user.create.mockImplementation(async (args) => ({
      id: 'new-user',
      username: args.data.username,
      email: args.data.email,
      role: args.data.role,
      isSuspended: false,
    }));

    service = new AdminService(
      prisma as unknown as PrismaService,
    );
  });

  it.each([
    Role.ADMIN,
    Role.MODERATOR,
    Role.USER,
  ])('allows admin to create %s accounts', async (role) => {
    const result = await service.createUser(
      'admin1',
      { ...dto, role },
    );

    expect(result.role).toBe(role);
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('rejects account creation by regular users', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...admin,
      role: Role.USER,
    });

    await expect(
      service.createUser('user1', dto),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(tx.user.create).not.toHaveBeenCalled();
  });

  it('rejects account creation by moderators', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...admin,
      role: Role.MODERATOR,
    });

    await expect(
      service.createUser('mod1', dto),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects suspended administrators', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...admin,
      isSuspended: true,
    });

    await expect(
      service.createUser('admin1', dto),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects duplicate accounts', async () => {
    tx.user.findFirst.mockResolvedValue({
      id: 'existing-user',
    });

    await expect(
      service.createUser('admin1', dto),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects passwords longer than 72 bytes', async () => {
    await expect(
      service.createUser('admin1', {
        ...dto,
        password: 'a'.repeat(73),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('hashes passwords before saving', async () => {
    await service.createUser('admin1', dto);

    const args = tx.user.create.mock.calls[0][0];
    const hash = args.data.passwordHash;

    expect(hash).not.toBe(dto.password);

    expect(
      await bcrypt.compare(dto.password, hash),
    ).toBe(true);
  });

  it('rechecks administrator permissions', async () => {
    tx.user.findUnique.mockResolvedValue({
      ...admin,
      role: Role.USER,
    });

    await expect(
      service.createUser('admin1', dto),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(tx.user.create).not.toHaveBeenCalled();
  });
});