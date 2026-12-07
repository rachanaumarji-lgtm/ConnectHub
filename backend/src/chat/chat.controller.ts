import { CreateDirectRoomDto } from './dto/create-direct-room.dto';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { ChatService } from './chat.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
  ) {}

  @Post('rooms')
  createRoom(
    @Body() dto: CreateRoomDto,
    @Request() req: {
      user: { userId: string };
    },
  ) {
    return this.chatService.createRoom(
      req.user.userId,
      dto,
    );
  }

  @Get('rooms')
  listRooms(
    @Request() req: {
      user: { userId: string };
    },
  ) {
    return this.chatService.listRooms(
      req.user.userId,
    );
  }

  @Get('rooms/:roomId/messages')
  getMessages(
    @Param('roomId', ParseUUIDPipe)
    roomId: string,

    @Request() req: {
      user: { userId: string };
    },
  ) {
    return this.chatService.getMessages(
      roomId,
      req.user.userId,
    );
  }
  @Post('rooms/direct')
createDirectRoom(
  @Body() dto: CreateDirectRoomDto,
  @Request() req: { user: { userId: string } },
) {
  return this.chatService.createDirectRoom(
    req.user.userId,
    dto.userId,
  );
}
}