import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { ModerationModule } from '../moderation/moderation.module';

import { DigestsService } from './digests.service';
import { DigestsController } from './digests.controller';
import { DigestsProcessor } from './digests.processor';

@Module({
  imports: [
    AuthModule,
    JobsModule,
    ModerationModule,
  ],
  controllers: [DigestsController],
  providers: [
    DigestsService,
    ...(process.env.APP_ROLE !== 'ws'
      ? [DigestsProcessor]
      : []),
  ],
})
export class DigestsModule {}