import { IsBoolean } from 'class-validator';

export class UpdateSuspensionDto {
  @IsBoolean()
  isSuspended!: boolean;
}