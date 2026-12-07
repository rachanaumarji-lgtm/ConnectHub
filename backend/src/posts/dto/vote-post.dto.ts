import { IsEnum } from 'class-validator';
import { VoteType } from '@prisma/client';

export class VotePostDto {
  @IsEnum(VoteType)
  type!: VoteType;
}