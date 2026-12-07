import { IsUUID } from 'class-validator';

export class RoomEventDto {
  @IsUUID()
  roomId!: string;
}