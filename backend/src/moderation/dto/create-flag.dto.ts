import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { FlagReason } from '@prisma/client';

export class CreateFlagDto {
  @IsOptional()
  @IsUUID()
  postId?: string;

  @IsOptional()
  @IsUUID()
  commentId?: string;

  @IsOptional()
  @IsUUID()
  messageId?: string;

  @IsEnum(FlagReason)
  reason!: FlagReason;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}