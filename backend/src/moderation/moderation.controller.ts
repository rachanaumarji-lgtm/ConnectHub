import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ModeratorGuard } from './moderator.guard';
import { ModerationService } from './moderation.service';
import { CreateFlagDto } from './dto/create-flag.dto';
import { ReviewFlagDto } from './dto/review-flag.dto';

@Controller('moderation')
@UseGuards(JwtAuthGuard)
export class ModerationController {
  constructor(
    private readonly moderation: ModerationService,
  ) {}

  @Post('flags')
  createFlag(
    @Request() req: { user: { userId: string } },
    @Body() dto: CreateFlagDto,
  ) {
    return this.moderation.createFlag(
      req.user.userId,
      dto,
    );
  }

  @Get('queue')
  @UseGuards(ModeratorGuard)
  getQueue() {
    return this.moderation.getQueue();
  }

  @Patch('flags/:id')
  @UseGuards(ModeratorGuard)
  reviewFlag(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: ReviewFlagDto,
  ) {
    return this.moderation.reviewFlag(
      id,
      req.user.userId,
      dto,
    );
  }
}