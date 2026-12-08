import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
} from '@nestjs/websockets';

import { Namespace, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({
  namespace: '/notify',
})
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection
{
  @WebSocketServer()
  server!: Namespace;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Namespace) {
    server.use(async (client, next) => {
      try {
        const origin = client.handshake.headers.origin;

        const allowedOrigin =
          this.config.get<string>('FRONTEND_URL') ||
          'http://localhost:3000';

        if (origin && origin !== allowedOrigin) {
          return next(new Error('Origin not allowed'));
        }

        const token = client.handshake.auth?.token;

        if (typeof token !== 'string') {
          return next(new Error('Authentication required'));
        }

        const payload =
          await this.jwtService.verifyAsync<{
            sub: string;
            exp: number;
          }>(token, {
            algorithms: ['HS256'],
          });

        const user = await this.prisma.user.findUnique({
          where: { id: payload.sub },
        });

        if (!user || user.isSuspended) {
          return next(new Error('Access denied'));
        }

        client.data.userId = user.id;
        client.data.expiresAt = payload.exp * 1000;

        next();
      } catch {
        next(new Error('Invalid JWT token'));
      }
    });
  }

  async handleConnection(client: Socket) {
    await client.join(`user:${client.data.userId}`);

    client.emit('notification:connected', {
      userId: client.data.userId,
    });

    const timer = setTimeout(() => {
      client.disconnect(true);
    }, Math.max(0, client.data.expiresAt - Date.now()));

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
  clearTimeout(timer);
  clearInterval(accountTimer);
});
  }

  notify(userId: string, notification: unknown) {
    this.server
      ?.to(`user:${userId}`)
      .emit('notification:new', notification);
  }
}