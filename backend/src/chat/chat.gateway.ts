import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WsException,
} from '@nestjs/websockets';

import {
  Logger,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { Namespace, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { ChatService } from './chat.service';
import { PrismaService } from '../prisma/prisma.service';
import { RoomEventDto } from './dto/room-event.dto';
import { SendMessageDto } from './dto/send-message.dto';

@WebSocketGateway({
  namespace: '/chat',
  maxHttpBufferSize: 100000,
})
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: () =>
      new WsException('Invalid event payload'),
  }),
)
export class ChatGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Namespace;

  private readonly logger =
    new Logger(ChatGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly chatService: ChatService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Namespace) {
    server.use(async (client, next) => {
      try {
        const origin =
          client.handshake.headers.origin;

        const allowedOrigin =
          this.config.get<string>('FRONTEND_URL') ||
          'http://localhost:3000';

        if (origin && origin !== allowedOrigin) {
          return next(
            new Error('Origin not allowed'),
          );
        }

        const token =
          client.handshake.auth?.token;

        if (typeof token !== 'string') {
          return next(
            new Error('Authentication required'),
          );
        }

        const payload =
          await this.jwtService.verifyAsync<{
            sub: string;
            exp: number;
          }>(token, {
            algorithms: ['HS256'],
          });

        const user =
          await this.prisma.user.findUnique({
            where: {
              id: payload.sub,
            },
            select: {
              id: true,
              username: true,
              isSuspended: true,
            },
          });

        if (!user || user.isSuspended) {
          return next(
            new Error('Access denied'),
          );
        }

        client.data.userId = user.id;
        client.data.username = user.username;
        client.data.expiresAt =
          payload.exp * 1000;

        next();
      } catch {
        next(new Error('Invalid JWT token'));
      }
    });

    this.logger.log('Chat gateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(
      `Connected: ${client.data.username}`,
    );

    client.emit('connection:success', {
      userId: client.data.userId,
      username: client.data.username,
    });

    const remaining =
      client.data.expiresAt - Date.now();

    const expiryTimer = setTimeout(() => {
      client.disconnect(true);
    }, Math.max(0, remaining));

    const accountTimer = setInterval(async () => {
  try {
    const user = await this.prisma.user.findUnique({
      where: {
        id: client.data.userId,
      },
      select: {
        isSuspended: true,
      },
    });

    if (!user || user.isSuspended) {
      client.disconnect(true);
    }
  } catch {
    client.disconnect(true);
  }
}, 5000);

client.once('disconnect', () => {
  clearTimeout(expiryTimer);
  clearInterval(accountTimer);
});
  }

  handleDisconnect(client: Socket) {
    this.logger.log(
      `Disconnected: ${client.id}`,
    );
  }

  private getUserId(client: Socket): string {
    if (
      !client.data.userId ||
      Date.now() >= client.data.expiresAt
    ) {
      client.disconnect(true);

      throw new WsException(
        'Authentication expired',
      );
    }

    return client.data.userId;
  }

  private roomKey(roomId: string) {
    return `room:${roomId}`;
  }

  private async verifyRoom(
    client: Socket,
    roomId: string,
    requireJoined = true,
  ) {
    const userId = this.getUserId(client);
    const key = this.roomKey(roomId);

    try {
      await this.chatService.assertMembership(
        roomId,
        userId,
      );
    } catch {
      await client.leave(key);

      throw new WsException(
        'Room access denied',
      );
    }

    if (
      requireJoined &&
      !client.rooms.has(key)
    ) {
      throw new WsException(
        'Join the room first',
      );
    }

    return userId;
  }

  @SubscribeMessage('conversation:join')
  async joinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: RoomEventDto,
  ) {
    const userId = await this.verifyRoom(
      client,
      dto.roomId,
      false,
    );

    const key = this.roomKey(dto.roomId);

    await client.join(key);

    client.to(key).emit('room:user-joined', {
      roomId: dto.roomId,
      userId,
      username: client.data.username,
    });

    return {
      success: true,
      roomId: dto.roomId,
    };
  }

  @SubscribeMessage('conversation:leave')
  async leaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: RoomEventDto,
  ) {
    const userId = this.getUserId(client);
    const key = this.roomKey(dto.roomId);

    if (client.rooms.has(key)) {
      client.to(key).emit('typing:stop', {
        roomId: dto.roomId,
        userId,
      });

      client.to(key).emit('room:user-left', {
        roomId: dto.roomId,
        userId,
      });

      await client.leave(key);
    }

    return {
      success: true,
      roomId: dto.roomId,
    };
  }

  @SubscribeMessage('typing:start')
  async typingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: RoomEventDto,
  ) {
    const userId = await this.verifyRoom(
      client,
      dto.roomId,
    );

    client
      .to(this.roomKey(dto.roomId))
      .emit('typing:start', {
        roomId: dto.roomId,
        userId,
        username: client.data.username,
      });

    return { success: true };
  }

  @SubscribeMessage('typing:stop')
  async typingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: RoomEventDto,
  ) {
    const userId = await this.verifyRoom(
      client,
      dto.roomId,
    );

    client
      .to(this.roomKey(dto.roomId))
      .emit('typing:stop', {
        roomId: dto.roomId,
        userId,
      });

    return { success: true };
  }

  @SubscribeMessage('message:send')
  async sendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: SendMessageDto,
  ) {
    const userId = await this.verifyRoom(
      client,
      dto.roomId,
    );

    try {
      const result =
        await this.chatService.sendMessage(
          userId,
          dto,
        );

      const key = this.roomKey(dto.roomId);

      if (!result.duplicate) {
        await this.chatService
  .notifyMessage(
    dto.roomId,
    userId,
    result.message.content,
    result.message.id,
  )
  .catch((error) => {
    console.error('Message notification failed:', error);
  });
        this.server
          .to(key)
          .emit('message:new', result.message);

        client.to(key).emit('typing:stop', {
          roomId: dto.roomId,
          userId,
        });
      }

      return {
        success: true,
        duplicate: result.duplicate,
        message: result.message,
      };
    } catch {
      this.logger.warn('Message rejected');

      throw new WsException(
        'Unable to send message',
      );
    }
  }
}