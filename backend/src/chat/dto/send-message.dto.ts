import {
  IsUUID,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
} from 'class-validator';

export class SendMessageDto {
  @IsUUID()
  roomId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  content!: string;

  @IsUUID()
  clientMessageId!: string;

  @IsOptional()
  @IsUUID()
  replyToId?: string;
}