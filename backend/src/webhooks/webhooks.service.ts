import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomBytes } from 'crypto';
import { Prisma, WebhookEvent } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { WEBHOOK_QUEUE } from '../jobs/queue.constants';
import { CreateWebhookDto } from './dto/create-webhook.dto';

@Injectable()
export class WebhooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,

    @InjectQueue(WEBHOOK_QUEUE)
    private readonly queue: Queue,
  ) {}

  validateUrl(value: string) {
    let url: URL;

    try {
      url = new URL(value);
    } catch {
      throw new BadRequestException(
        'Invalid webhook URL',
      );
    }

    const allowed = (
      this.config.get<string>(
        'WEBHOOK_ALLOWED_ORIGINS',
      ) || ''
    )
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.hash ||
      !allowed.includes(url.origin)
    ) {
      throw new BadRequestException(
        'Webhook destination is not allowed',
      );
    }

    return url.toString();
  }

  async create(
    ownerId: string,
    dto: CreateWebhookDto,
  ) {
    return this.prisma.webhook.create({
      data: {
        ownerId,
        name: dto.name,
        url: this.validateUrl(dto.url),
        events: dto.events,
        secret: randomBytes(32).toString('hex'),
      },
    });
  }

  async findAll(ownerId: string) {
    return this.prisma.webhook.findMany({
      where: { ownerId },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async remove(ownerId: string, id: string) {
    const result = await this.prisma.webhook.deleteMany({
      where: { id, ownerId },
    });

    if (!result.count) {
      throw new NotFoundException('Webhook not found');
    }

    return { message: 'Webhook deleted' };
  }

  async getDeliveries(ownerId: string, id: string) {
    const webhook = await this.prisma.webhook.findFirst({
      where: { id, ownerId },
    });

    if (!webhook) {
      throw new NotFoundException('Webhook not found');
    }

    return this.prisma.webhookDelivery.findMany({
      where: { webhookId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async publish(
    event: WebhookEvent,
    eventId: string,
    ownerId: string,
    payload: Prisma.InputJsonValue,
  ) {
    const webhooks = await this.prisma.webhook.findMany({
      where: {
        ownerId,
        isActive: true,
        events: { has: event },
      },
    });

    for (const webhook of webhooks) {
      const delivery =
        await this.prisma.webhookDelivery.upsert({
          where: {
            webhookId_event_eventId: {
              webhookId: webhook.id,
              event,
              eventId,
            },
          },
          update: {},
          create: {
            webhookId: webhook.id,
            event,
            eventId,
            payload,
          },
        });

      if (delivery.status === 'SUCCESS') {
        continue;
      }

      await this.queue.add(
        'deliver-webhook',
        { deliveryId: delivery.id },
        { jobId: delivery.id },
      );
    }
  }
}