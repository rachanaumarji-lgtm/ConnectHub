import {
  Controller,
  Get,
  Patch,
  Param,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  findAll(
    @Request() req: { user: { userId: string } },
  ) {
    return this.notifications.findAll(req.user.userId);
  }

  @Get('unread-count')
  unreadCount(
    @Request() req: { user: { userId: string } },
  ) {
    return this.notifications.unreadCount(req.user.userId);
  }

  @Patch('read-all')
  markAllRead(
    @Request() req: { user: { userId: string } },
  ) {
    return this.notifications.markAllRead(req.user.userId);
  }

  @Patch(':id/read')
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { userId: string } },
  ) {
    return this.notifications.markRead(req.user.userId, id);
  }
}