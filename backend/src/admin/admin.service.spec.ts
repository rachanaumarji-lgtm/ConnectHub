import { jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AdminService', () => {
  const tx = {
    user: {
      findUnique: jest.fn<() => Promise<any>>(),
      count: jest.fn<() => Promise<number>>(),
      update: jest.fn<() => Promise<any>>(),
    },
  };

  const prisma = {
    $transaction: jest.fn(
      async (callback: (client: typeof tx) => Promise<any>) =>
        callback(tx),
    ),
  };

  let service: AdminService;

  beforeEach(() => {
    jest.clearAllMocks();

    service = new AdminService(
      prisma as unknown as PrismaService,
    );
  });

  it('prevents changing your own role', async () => {
    await expect(
      service.updateRole('admin1', 'admin1', Role.USER),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('prevents suspending your own account', async () => {
    await expect(
      service.updateSuspension('admin1', 'admin1', true),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects role changes by regular users', async () => {
    tx.user.findUnique.mockResolvedValueOnce({
      id: 'user1',
      role: Role.USER,
      isSuspended: false,
    });

    await expect(
      service.updateRole('user1', 'user2', Role.ADMIN),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects changes by suspended administrators', async () => {
    tx.user.findUnique.mockResolvedValueOnce({
      id: 'admin1',
      role: Role.ADMIN,
      isSuspended: true,
    });

    await expect(
      service.updateRole('admin1', 'user1', Role.MODERATOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows administrators to promote users', async () => {
    tx.user.findUnique
      .mockResolvedValueOnce({
        id: 'admin1',
        role: Role.ADMIN,
        isSuspended: false,
      })
      .mockResolvedValueOnce({
        id: 'user1',
        role: Role.USER,
        isSuspended: false,
      });

    tx.user.update.mockResolvedValueOnce({
      id: 'user1',
      role: Role.MODERATOR,
    });

    const result = await service.updateRole(
      'admin1',
      'user1',
      Role.MODERATOR,
    );

    expect(result.role).toBe(Role.MODERATOR);
  });

  it('allows administrators to suspend users', async () => {
    tx.user.findUnique
      .mockResolvedValueOnce({
        id: 'admin1',
        role: Role.ADMIN,
        isSuspended: false,
      })
      .mockResolvedValueOnce({
        id: 'user1',
        role: Role.USER,
        isSuspended: false,
      });

    tx.user.update.mockResolvedValueOnce({
      id: 'user1',
      isSuspended: true,
    });

    const result = await service.updateSuspension(
      'admin1',
      'user1',
      true,
    );

    expect(result.isSuspended).toBe(true);
  });

  it('allows administrators to reactivate users', async () => {
    tx.user.findUnique
      .mockResolvedValueOnce({
        id: 'admin1',
        role: Role.ADMIN,
        isSuspended: false,
      })
      .mockResolvedValueOnce({
        id: 'user1',
        role: Role.USER,
        isSuspended: true,
      });

    tx.user.update.mockResolvedValueOnce({
      id: 'user1',
      isSuspended: false,
    });

    const result = await service.updateSuspension(
      'admin1',
      'user1',
      false,
    );

    expect(result.isSuspended).toBe(false);
  });
});