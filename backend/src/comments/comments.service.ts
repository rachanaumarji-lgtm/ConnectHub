import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import {
  PostStatus,
  NotificationType,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    postId: string,
    userId: string,
    dto: CreateCommentDto,
  ) {
    const content = dto.content.trim();

    if (!content) {
      throw new BadRequestException('Comment cannot be empty');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const post = await tx.post.findFirst({
        where: {
          id: postId,
          deletedAt: null,
          status: { not: PostStatus.HIDDEN },
        },
      });

      if (!post) {
        throw new NotFoundException('Post not found');
      }

      if (post.status === PostStatus.LOCKED) {
        throw new ForbiddenException('Post is locked');
      }

      let recipientId = post.authorId;

      if (dto.parentId) {
        const parent = await tx.comment.findFirst({
          where: {
            id: dto.parentId,
            postId,
            deletedAt: null,
          },
        });

        if (!parent) {
          throw new BadRequestException('Invalid parent comment');
        }

        recipientId = parent.authorId;
      }

      const comment = await tx.comment.create({
        data: {
          content,
          postId,
          authorId: userId,
          parentId: dto.parentId || null,
        },
        include: {
          author: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
            },
          },
          parent: {
            select: {
              id: true,
              content: true,
              authorId: true,
            },
          },
        },
      });

      return { comment, recipientId };
    });

    const link = `/posts/${postId}`;

    try {
      if (result.recipientId !== userId) {
        await this.notifications.create(
          result.recipientId,
          dto.parentId
            ? NotificationType.REPLY
            : NotificationType.COMMENT,
          dto.parentId
            ? 'New reply'
            : 'New comment',
          `${result.comment.author.username} responded to your content.`,
          link,
          {
            postId,
            commentId: result.comment.id,
          },
        );
      }

      await this.notifications.notifyMentions(
        content,
        userId,
        link,
        [result.recipientId],
      );
    } catch (error) {
      console.error('Comment notification failed:', error);
    }

    return result.comment;
  }
}