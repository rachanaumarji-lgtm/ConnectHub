import { IsEnum } from 'class-validator';
import { Role } from '@prisma/client';
import { RegisterDto } from '../../auth/dto/register.dto';

export class CreateUserDto extends RegisterDto {
  @IsEnum(Role)
  role!: Role;
}