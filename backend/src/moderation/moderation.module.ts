import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ModerationService } from './moderation.service';
import { ModerationController } from './moderation.controller';
import { ModeratorGuard } from './moderator.guard';
import { ToxicityService } from './toxicity.service';

@Module({
  imports: [AuthModule],
  controllers: [ModerationController],
  providers: [
    ModerationService,
    ModeratorGuard,
    ToxicityService,
  ],
  exports: [
    ModerationService,
    ModeratorGuard,
    ToxicityService,
  ],
})
export class ModerationModule {}