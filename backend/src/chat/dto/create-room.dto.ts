import {
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsIn,
  IsArray,
  ArrayMaxSize,
  IsUUID,
} from 'class-validator';

export class CreateRoomDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsIn(['GROUP', 'PUBLIC'])
  type!: 'GROUP' | 'PUBLIC';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  memberIds?: string[];
}