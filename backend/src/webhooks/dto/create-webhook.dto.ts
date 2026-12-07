import {
  IsString,
  Length,
  IsUrl,
  IsArray,
  ArrayNotEmpty,
  ArrayUnique,
  IsEnum,
} from 'class-validator';

import { WebhookEvent } from '@prisma/client';

export class CreateWebhookDto {
  @IsString()
  @Length(2, 100)
  name!: string;

  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    require_tld: false,
  })
  url!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(WebhookEvent, { each: true })
  events!: WebhookEvent[];
}