import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';

import {
  DIGEST_QUEUE,
  WEBHOOK_QUEUE,
} from './queue.constants';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (config: ConfigService) => {
        const redis = new URL(
          config.get<string>('REDIS_URL') ||
            'redis://localhost:6379',
        );

        return {
          connection: {
            host: redis.hostname,
            port: Number(redis.port || 6379),
            username: redis.username
              ? decodeURIComponent(redis.username)
              : undefined,
            password: redis.password
              ? decodeURIComponent(redis.password)
              : undefined,
          },
        };
      },
    }),

    BullModule.registerQueue(
      {
        name: DIGEST_QUEUE,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 5000,
          },
          removeOnComplete: 100,
          removeOnFail: 500,
        },
      },
      {
        name: WEBHOOK_QUEUE,
        defaultJobOptions: {
          attempts: 5,
          backoff: {
            type: 'exponential',
            delay: 3000,
          },
          removeOnComplete: 100,
          removeOnFail: 500,
        },
      },
    ),
  ],
  exports: [BullModule],
})
export class JobsModule {}