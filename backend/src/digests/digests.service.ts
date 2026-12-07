import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';

import { PrismaService } from '../prisma/prisma.service';
import { DIGEST_QUEUE } from '../jobs/queue.constants';

@Injectable()
export class DigestsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,

    @InjectQueue(DIGEST_QUEUE)
    private readonly queue: Queue,
  ) {}

  async onModuleInit() {
    if (process.env.APP_ROLE === 'ws') {
  return;
}
    await this.queue.upsertJobScheduler(
      'daily-digest-scheduler',
      {
        pattern:
          this.config.get<string>('DIGEST_CRON') ||
          '0 8 * * *',
        tz:
          this.config.get<string>('DIGEST_TIMEZONE') ||
          'Asia/Kolkata',
      },
      {
        name: 'generate-digests',
        data: {},
      },
    );
  }

  async trigger() {
    const job = await this.queue.add(
      'generate-digests',
      {},
    );

    return {
      message: 'Daily digest job queued',
      jobId: job.id,
    };
  }

  async findMine(userId: string) {
    return this.prisma.dailyDigest.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 30,
    });
  }

  async generate() {
    const offset = 330 * 60 * 1000;
    const localNow = new Date(Date.now() + offset);

    const end = new Date(
      Date.UTC(
        localNow.getUTCFullYear(),
        localNow.getUTCMonth(),
        localNow.getUTCDate(),
      ) - offset,
    );

    const start = new Date(
      end.getTime() - 24 * 60 * 60 * 1000,
    );

    const date = new Date(
      start.getTime() + offset,
    ).toISOString().slice(0, 10);

    const range = {
      gte: start,
      lt: end,
    };

    const postCount = await this.prisma.post.count({
      where: {
        createdAt: range,
        deletedAt: null,
        status: 'PUBLISHED',
      },
    });

    const commentCount =
      await this.prisma.comment.count({
        where: {
          createdAt: range,
          deletedAt: null,
          post: {
            deletedAt: null,
            status: 'PUBLISHED',
          },
        },
      });

    const users = await this.prisma.user.findMany({
      where: { isSuspended: false },
      select: { id: true },
    });

    let generated = 0;

    for (const user of users) {
      const messageCount =
        await this.prisma.message.count({
          where: {
            createdAt: range,
            deletedAt: null,
            senderId: { not: user.id },
            room: {
              members: {
                some: {
                  userId: user.id,
                  joinedAt: { lte: start },
                },
              },
            },
          },
        });

      const created = await this.prisma.$transaction(
        async (tx) => {
          const result = await tx.dailyDigest.createMany({
            data: [{
              userId: user.id,
              date,
              postCount,
              commentCount,
              messageCount,
            }],
            skipDuplicates: true,
          });

          if (result.count === 0) {
            return false;
          }

          await tx.notification.create({
            data: {
              userId: user.id,
              type: 'SYSTEM',
              title: 'Your ConnectHub Daily Digest',
              body:
                `${postCount} new posts, ` +
                `${commentCount} new comments and ` +
                `${messageCount} new messages on ${date}.`,
              link: '/',
              metadata: {
                date,
                postCount,
                commentCount,
                messageCount,
              },
            },
          });

          return true;
        },
      );

      if (created) generated++;
    }

    return {
      date,
      generated,
      totalUsers: users.length,
    };
  }
}