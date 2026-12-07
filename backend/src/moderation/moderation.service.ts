import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateFlagDto } from './dto/create-flag.dto';
import { ReviewFlagDto } from './dto/review-flag.dto';

@Injectable()
export class ModerationService {
  constructor(private readonly prisma: PrismaService) {}

  async createFlag(userId: string, dto: CreateFlagDto) {
    const targets = [
      dto.postId,
      dto.commentId,
      dto.messageId,
    ].filter(Boolean);

    if (targets.length !== 1) {
      throw new BadRequestException(
        'Exactly one content target is required',
      );
    }

    if (dto.postId) {
      const post = await this.prisma.post.findFirst({
        where: {
          id: dto.postId,
          deletedAt: null,
          status: { not: 'HIDDEN' },
        },
      });

      if (!post) {
        throw new NotFoundException('Post not found');
      }
    }

    if (dto.commentId) {
      const comment = await this.prisma.comment.findFirst({
        where: {
          id: dto.commentId,
          deletedAt: null,
          post: {
            deletedAt: null,
            status: { not: 'HIDDEN' },
          },
        },
      });

      if (!comment) {
        throw new NotFoundException('Comment not found');
      }
    }

    if (dto.messageId) {
      const message = await this.prisma.message.findFirst({
        where: {
          id: dto.messageId,
          deletedAt: null,
        },
      });

      if (!message) {
        throw new NotFoundException('Message not found');
      }

      const membership =
        await this.prisma.roomMember.findUnique({
          where: {
            roomId_userId: {
              roomId: message.roomId,
              userId,
            },
          },
        });

      if (!membership) {
        throw new ForbiddenException('Room access denied');
      }
    }

    const target = {
      postId: dto.postId ?? null,
      commentId: dto.commentId ?? null,
      messageId: dto.messageId ?? null,
    };

    const existing =
      await this.prisma.moderationFlag.findFirst({
        where: {
          reporterId: userId,
          ...target,
          status: {
            in: ['PENDING', 'REVIEWING'],
          },
        },
      });

    if (existing) {
      throw new ConflictException(
        'Content already reported',
      );
    }

    return this.prisma.moderationFlag.create({
      data: {
        reporterId: userId,
        ...target,
        reason: dto.reason,
        description: dto.description,
      },
    });
  }

  getQueue() {
    return this.prisma.moderationFlag.findMany({
      where: {
        status: {
          in: ['PENDING', 'REVIEWING'],
        },
      },
      include: {
        reporter: {
          select: {
            id: true,
            username: true,
          },
        },
        post: true,
        comment: true,
        message: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: 100,
    });
  }

  async reviewFlag(
    flagId: string,
    reviewerId: string,
    dto: ReviewFlagDto,
  ) {
    const result =
      await this.prisma.moderationFlag.updateMany({
        where: {
          id: flagId,
          status: {
            in: ['PENDING', 'REVIEWING'],
          },
        },
        data: {
          status: dto.status,
          resolution: dto.resolution,
          reviewerId,
          reviewedAt: new Date(),
        },
      });

    if (result.count === 0) {
      throw new NotFoundException(
        'Pending flag not found',
      );
    }

    return this.prisma.moderationFlag.findUnique({
      where: { id: flagId },
    });
  }
}