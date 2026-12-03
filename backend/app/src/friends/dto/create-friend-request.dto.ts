import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class CreateFriendRequestDto {
  @ApiProperty({
    description: 'User who should receive the request.',
    example: 12,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  receiverUserId!: number;
}
