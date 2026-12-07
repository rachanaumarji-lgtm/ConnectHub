import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';

import { WebhooksService } from './webhooks.service';
import { WebhooksController } from './webhooks.controller';
import { WebhooksProcessor } from './webhooks.processor';

@Module({
  imports: [AuthModule, JobsModule],
  controllers: [WebhooksController],
  providers: [
    WebhooksService,
    ...(process.env.APP_ROLE !== 'ws'
      ? [WebhooksProcessor]
      : []),
  ],
  exports: [WebhooksService],
})
export class WebhooksModule {}