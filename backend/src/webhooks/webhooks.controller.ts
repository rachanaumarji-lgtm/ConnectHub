import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Request,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';

@Controller('webhooks')
@UseGuards(JwtAuthGuard)
export class WebhooksController {
  constructor(
    private readonly webhooksService: WebhooksService,
  ) {}

  @Post()
  create(
    @Request() req: { user: { userId: string } },
    @Body() dto: CreateWebhookDto,
  ) {
    return this.webhooksService.create(
      req.user.userId,
      dto,
    );
  }

  @Get()
  findAll(
    @Request() req: { user: { userId: string } },
  ) {
    return this.webhooksService.findAll(
      req.user.userId,
    );
  }

  @Get(':id/deliveries')
  getDeliveries(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.webhooksService.getDeliveries(
      req.user.userId,
      id,
    );
  }

  @Delete(':id')
  remove(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.webhooksService.remove(
      req.user.userId,
      id,
    );
  }
}