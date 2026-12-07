import { Module } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { WebhooksModule } from '../webhooks/webhooks.module';
@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    WebhooksModule,
  ],
  controllers: [ChatController],
  providers: [
    ChatService,
    ChatGateway,
  ],
  exports: [ChatService],
})
export class ChatModule {}