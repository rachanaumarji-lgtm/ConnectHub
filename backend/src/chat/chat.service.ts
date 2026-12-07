import { WebhooksService } from '../webhooks/webhooks.service';
import { NotificationType } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

import {
  Prisma,
  RoomRole,
  MessageType,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { SendMessageDto } from './dto/send-message.dto';

const messageInclude = {
  sender: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
    },
  },
} satisfies Prisma.MessageInclude;

@Injectable()
export class ChatService {
  constructor(
  private readonly prisma: PrismaService,
  private readonly notifications: NotificationsService,
  private readonly webhooksService: WebhooksService,
) {}

  async createRoom(
    userId: string,
    dto: CreateRoomDto,
  ) {
    const name = dto.name.trim();

    if (name.length < 2) {
      throw new BadRequestException('Invalid room name');
    }

    const memberIds = [
      ...new Set([
        userId,
        ...(dto.memberIds || []),
      ]),
    ];

    const validUsers = await this.prisma.user.count({
      where: {
        id: { in: memberIds },
        isSuspended: false,
      },
    });

    if (validUsers !== memberIds.length) {
      throw new BadRequestException(
        'One or more members are invalid',
      );
    }

    return this.prisma.room.create({
      data: {
        name,
        description: dto.description,
        type: dto.type,
        ownerId: userId,

        members: {
          create: memberIds.map((id) => ({
            userId: id,
            role:
              id === userId
                ? RoomRole.OWNER
                : RoomRole.MEMBER,
          })),
        },
      },
      include: {
        members: true,
      },
    });
  }

  listRooms(userId: string) {
    
    return this.prisma.room.findMany({
      where: {
        members: {
          some: { userId },
        },
      },
      include: {
        _count: {
          select: {
            members: true,
            messages: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
  }
  async createDirectRoom(userId: string, otherUserId: string) {
  if (userId === otherUserId) {
    throw new BadRequestException(
      'Cannot create a direct room with yourself',
    );
  }

  const otherUser = await this.prisma.user.findFirst({
    where: {
      id: otherUserId,
      isSuspended: false,
    },
  });

  if (!otherUser) {
    throw new BadRequestException('User not found');
  }

  const directKey = [userId, otherUserId].sort().join(':');

  const existing = await this.prisma.room.findUnique({
    where: { directKey },
    include: { members: true },
  });

  if (existing) return existing;

  try {
    return await this.prisma.room.create({
      data: {
        type: 'DIRECT',
        directKey,
        ownerId: userId,
        members: {
          create: [
            {
              userId,
              role: 'OWNER',
            },
            {
              userId: otherUserId,
              role: 'MEMBER',
            },
          ],
        },
      },
      include: {
        members: true,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const room = await this.prisma.room.findUnique({
        where: { directKey },
        include: { members: true },
      });

      if (room) return room;
    }

    throw error;
  }
}

  async assertMembership(
    roomId: string,
    userId: string,
  ) {
    const member =
      await this.prisma.roomMember.findUnique({
        where: {
          roomId_userId: {
            roomId,
            userId,
          },
        },
        include: {
          user: {
            select: {
              isSuspended: true,
            },
          },
        },
      });

    if (!member || member.user.isSuspended) {
      throw new ForbiddenException(
        'Room access denied',
      );
    }

    return member;
  }

  async getMessages(
    roomId: string,
    userId: string,
  ) {
    await this.assertMembership(roomId, userId);

    const messages =
      await this.prisma.message.findMany({
        where: {
          roomId,
          deletedAt: null,
        },
        include: messageInclude,
        orderBy: [
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
        take: 50,
      });

    return messages.reverse();
  }

  async sendMessage(
    userId: string,
    dto: SendMessageDto,
  ) {
    await this.assertMembership(
      dto.roomId,
      userId,
    );

    const content = dto.content.trim();

    if (!content) {
      throw new BadRequestException(
        'Message cannot be empty',
      );
    }

    if (dto.replyToId) {
      const parent =
        await this.prisma.message.findFirst({
          where: {
            id: dto.replyToId,
            roomId: dto.roomId,
            deletedAt: null,
          },
        });

      if (!parent) {
        throw new BadRequestException(
          'Invalid reply message',
        );
      }
    }

    const uniqueKey = {
      senderId_clientMessageId: {
        senderId: userId,
        clientMessageId: dto.clientMessageId,
      },
    };

    const existing =
      await this.prisma.message.findUnique({
        where: uniqueKey,
        include: messageInclude,
      });

    const checkExisting = (
      message: NonNullable<typeof existing>,
    ) => {
      if (
        message.roomId !== dto.roomId ||
        message.content !== content ||
        message.replyToId !==
          (dto.replyToId || null)
      ) {
        throw new ConflictException(
          'Message ID already used',
        );
      }

      return {
        message,
        duplicate: true,
      };
    };

    if (existing) {
      return checkExisting(existing);
    }

    try {
      const message =
        await this.prisma.$transaction(
          async (tx) => {
            const created =
              await tx.message.create({
                data: {
                  roomId: dto.roomId,
                  senderId: userId,
                  content,
                  type: MessageType.TEXT,
                  clientMessageId:
                    dto.clientMessageId,
                  replyToId:
                    dto.replyToId || null,
                },
                include: messageInclude,
              });

            await tx.room.update({
              where: {
                id: dto.roomId,
              },
              data: {
                updatedAt: new Date(),
              },
            });

            return created;
          },
        );
await this.webhooksService.publish(
  'MESSAGE_CREATED',
  message.id,
  message.senderId,
  {
    id: message.id,
    roomId: message.roomId,
    senderId: message.senderId,
    createdAt: message.createdAt.toISOString(),
  },
).catch((error) => {
  console.error('Message webhook failed', error);
});
      return {
        message,
        duplicate: false,
      };
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const duplicate =
          await this.prisma.message.findUnique({
            where: uniqueKey,
            include: messageInclude,
          });

        if (duplicate) {
          return checkExisting(duplicate);
        }
      }

      throw error;
    }
  }
  async notifyMessage(
  roomId: string,
  senderId: string,
  content: string,
  messageId: string,
) {
  const room = await this.prisma.room.findUnique({
    where: { id: roomId },
    include: {
      members: {
        include: {
          user: {
            select: { isSuspended: true },
          },
        },
      },
    },
  });

  if (!room) return;

  const recipients = room.members.filter(
    (member) =>
      member.userId !== senderId &&
      !member.isMuted &&
      !member.user.isSuspended,
  );

  const link = `/chat?roomId=${roomId}`;

  if (room.type === 'DIRECT') {
    for (const member of recipients) {
      await this.notifications.create(
        member.userId,
        NotificationType.MESSAGE,
        'New direct message',
        'You received a new direct message.',
        link,
        { roomId, messageId, senderId },
      );
    }
  }

  await this.notifications.notifyMentions(
    content,
    senderId,
    link,
    room.type === 'DIRECT'
      ? recipients.map((member) => member.userId)
      : [],
    recipients.map((member) => member.userId),
  );
}
}