import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { createHmac } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';
import { WEBHOOK_QUEUE } from '../jobs/queue.constants';
import { WebhooksService } from './webhooks.service';

@Processor(WEBHOOK_QUEUE)
export class WebhooksProcessor extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooksService: WebhooksService,
  ) {
    super();
  }

  async process(job: Job<{ deliveryId: string }>) {
    const delivery =
      await this.prisma.webhookDelivery.findUnique({
        where: { id: job.data.deliveryId },
        include: { webhook: true },
      });

    if (
      !delivery ||
      !delivery.webhook.isActive ||
      delivery.status === 'SUCCESS'
    ) {
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000);

    const body = JSON.stringify({
      id: delivery.id,
      event: delivery.event,
      eventId: delivery.eventId,
      timestamp,
      data: delivery.payload,
    });

    const signature = createHmac(
      'sha256',
      delivery.webhook.secret,
    )
      .update(`${timestamp}.${body}`)
      .digest('hex');

    let responseCode: number | null = null;

    try {
      const url = this.webhooksService.validateUrl(
        delivery.webhook.url,
      );

      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),

        headers: {
          'Content-Type': 'application/json',
          'X-ConnectHub-Event': delivery.event,
          'X-ConnectHub-Delivery': delivery.id,
          'X-ConnectHub-Timestamp': String(timestamp),
          'X-ConnectHub-Signature': `sha256=${signature}`,
        },

        body,
      });

      responseCode = response.status;

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      await this.prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'SUCCESS',
          attempts: { increment: 1 },
          responseCode,
          deliveredAt: new Date(),
          error: null,
        },
      });

      return { success: true };
    } catch (error) {
      const finalAttempt =
        job.attemptsMade + 1 >=
        (job.opts.attempts || 1);

      await this.prisma.webhookDelivery.updateMany({
        where: { id: delivery.id },
        data: {
          status: finalAttempt ? 'FAILED' : 'PENDING',
          attempts: { increment: 1 },
          responseCode,
          error: (error as Error).message,
        },
      });

      throw error;
    }
  }
}