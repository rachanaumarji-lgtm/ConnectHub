import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';

const userSelect = {
  id: true,
  username: true,
  email: true,
  displayName: true,
  role: true,
  isSuspended: true,
  createdAt: true,
  lastSeenAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createUser(
    actorId: string,
    dto: CreateUserDto,
  ) {
    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException(
        'Password must not exceed 72 bytes',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();

    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
    });

    if (
      !actor ||
      actor.role !== Role.ADMIN ||
      actor.isSuspended
    ) {
      throw new ForbiddenException(
        'Administrator access required',
      );
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      12,
    );

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const currentActor =
            await tx.user.findUnique({
              where: { id: actorId },
            });

          if (
            !currentActor ||
            currentActor.role !== Role.ADMIN ||
            currentActor.isSuspended
          ) {
            throw new ForbiddenException(
              'Administrator access required',
            );
          }

          const existingUser =
            await tx.user.findFirst({
              where: {
                OR: [{ email }, { username }],
              },
            });

          if (existingUser) {
            throw new ConflictException(
              'Email or username already exists',
            );
          }

          return tx.user.create({
            data: {
              email,
              username,
              passwordHash,
              displayName:
                dto.displayName?.trim() || username,
              role: dto.role,
              isSuspended: false,
            },
            select: userSelect,
          });
        },
        {
          isolationLevel:
            Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if (
        error instanceof
        Prisma.PrismaClientKnownRequestError
      ) {
        if (error.code === 'P2002') {
          throw new ConflictException(
            'Email or username already exists',
          );
        }

        if (error.code === 'P2034') {
          throw new ConflictException(
            'Concurrent account update. Please try again.',
          );
        }
      }

      throw error;
    }
  }

  async getUsers() {
    return this.prisma.user.findMany({
      select: userSelect,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getStats() {
    const [
      totalUsers,
      admins,
      moderators,
      regularUsers,
      suspendedUsers,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({
        where: { role: Role.ADMIN },
      }),
      this.prisma.user.count({
        where: { role: Role.MODERATOR },
      }),
      this.prisma.user.count({
        where: { role: Role.USER },
      }),
      this.prisma.user.count({
        where: { isSuspended: true },
      }),
    ]);

    return {
      totalUsers,
      admins,
      moderators,
      regularUsers,
      suspendedUsers,
      activeUsers: totalUsers - suspendedUsers,
    };
  }

  async updateRole(
    actorId: string,
    userId: string,
    role: Role,
  ) {
    if (actorId === userId) {
      throw new ForbiddenException(
        'You cannot change your own role',
      );
    }

    return this.updateAccount(actorId, userId, {
      role,
    });
  }

  async updateSuspension(
    actorId: string,
    userId: string,
    isSuspended: boolean,
  ) {
    if (actorId === userId) {
      throw new ForbiddenException(
        'You cannot suspend your own account',
      );
    }

    return this.updateAccount(actorId, userId, {
      isSuspended,
    });
  }

  private async updateAccount(
    actorId: string,
    userId: string,
    data: {
      role?: Role;
      isSuspended?: boolean;
    },
  ) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const actor = await tx.user.findUnique({
            where: { id: actorId },
          });

          if (
            !actor ||
            actor.role !== Role.ADMIN ||
            actor.isSuspended
          ) {
            throw new ForbiddenException(
              'Administrator access required',
            );
          }

          const user = await tx.user.findUnique({
            where: { id: userId },
          });

          if (!user) {
            throw new NotFoundException(
              'User not found',
            );
          }

          const nextRole = data.role ?? user.role;

          const nextSuspended =
            data.isSuspended ?? user.isSuspended;

          const removesActiveAdmin =
            user.role === Role.ADMIN &&
            !user.isSuspended &&
            (
              nextRole !== Role.ADMIN ||
              nextSuspended
            );

          if (removesActiveAdmin) {
            const activeAdmins =
              await tx.user.count({
                where: {
                  role: Role.ADMIN,
                  isSuspended: false,
                },
              });

            if (activeAdmins <= 1) {
              throw new ForbiddenException(
                'Cannot remove the last active administrator',
              );
            }
          }

          return tx.user.update({
            where: { id: userId },
            data,
            select: userSelect,
          });
        },
        {
          isolationLevel:
            Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Concurrent account update. Please try again.',
        );
      }

      throw error;
    }
  }
}