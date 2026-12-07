import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { Server, ServerOptions } from 'socket.io';

export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor!: ReturnType<typeof createAdapter>;

  private pubClient!: ReturnType<typeof createClient>;
  private subClient!: ReturnType<typeof createClient>;

  constructor(app: INestApplicationContext) {
    super(app);
  }

  async connectToRedis(redisUrl: string) {
    this.pubClient = createClient({
      url: redisUrl,
    });

    this.subClient = this.pubClient.duplicate();

    this.pubClient.on('error', (error) =>
      console.error('Redis publisher error:', error),
    );

    this.subClient.on('error', (error) =>
      console.error('Redis subscriber error:', error),
    );

    await Promise.all([
      this.pubClient.connect(),
      this.subClient.connect(),
    ]);

    this.adapterConstructor = createAdapter(
      this.pubClient,
      this.subClient,
    );

    console.log('Socket.IO Redis adapter connected');
  }

  createIOServer(
    port: number,
    options?: ServerOptions,
  ): Server {
    const server: Server = super.createIOServer(
      port,
      options,
    );

    server.adapter(this.adapterConstructor);

    return server;
  }

  async dispose() {
    await Promise.allSettled([
      this.pubClient?.quit(),
      this.subClient?.quit(),
    ]);
  }
}