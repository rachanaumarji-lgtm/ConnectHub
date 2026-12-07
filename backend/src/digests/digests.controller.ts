import {
  Controller,
  Get,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ModeratorGuard } from '../moderation/moderator.guard';
import { DigestsService } from './digests.service';

@Controller('digests')
@UseGuards(JwtAuthGuard)
export class DigestsController {
  constructor(
    private readonly digestsService: DigestsService,
  ) {}

  @Get()
  findMine(
    @Request() req: { user: { userId: string } },
  ) {
    return this.digestsService.findMine(
      req.user.userId,
    );
  }

  @Post('trigger')
  @UseGuards(ModeratorGuard)
  trigger() {
    return this.digestsService.trigger();
  }
}