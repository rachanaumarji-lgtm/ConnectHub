import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  NotificationType,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async create(
    userId: string,
    type: NotificationType,
    title: string,
    body: string,
    link?: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    const notification =
      await this.prisma.notification.create({
        data: {
          userId,
          type,
          title,
          body,
          link,
          metadata,
        },
      });

    this.gateway.notify(userId, notification);

    return notification;
  }

  async notifyMentions(
    content: string,
    senderId: string,
    link: string,
    excludeIds: string[] = [],
    allowedUserIds?: string[],
  ) {
    const usernames = [
      ...new Set(
        Array.from(
          content.matchAll(/(?:^|\s)@([a-zA-Z0-9_]{3,30})\b/g),
          (match) => match[1].toLowerCase(),
        ),
      ),
    ];

    if (!usernames.length) return [];

    const users = await this.prisma.user.findMany({
      where: {
        username: { in: usernames },
        isSuspended: false,
        id: {
          notIn: [senderId, ...excludeIds],
          ...(allowedUserIds
            ? { in: allowedUserIds }
            : {}),
        },
      },
    });

    return Promise.all(
      users.map((user) =>
        this.create(
          user.id,
          NotificationType.MENTION,
          'You were mentioned',
          'Someone mentioned you on ConnectHub.',
          link,
          { senderId },
        ),
      ),
    );
  }

  findAll(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    });

    return { count };
  }

  async markRead(userId: string, id: string) {
    const result =
      await this.prisma.notification.updateMany({
        where: {
          id,
          userId,
        },
        data: {
          isRead: true,
          readAt: new Date(),
        },
      });

    if (!result.count) {
      throw new NotFoundException('Notification not found');
    }

    return { success: true };
  }

  async markAllRead(userId: string) {
    const result =
      await this.prisma.notification.updateMany({
        where: {
          userId,
          isRead: false,
        },
        data: {
          isRead: true,
          readAt: new Date(),
        },
      });

    return {
      success: true,
      updated: result.count,
    };
  }
}