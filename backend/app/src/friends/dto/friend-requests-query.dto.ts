import { IsIn, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export const FRIEND_REQUEST_DIRECTIONS = ['incoming', 'outgoing'] as const;
export type FriendRequestDirection = (typeof FRIEND_REQUEST_DIRECTIONS)[number];

export class FriendRequestsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: FRIEND_REQUEST_DIRECTIONS,
    default: 'incoming',
  })
  @IsOptional()
  @IsIn(FRIEND_REQUEST_DIRECTIONS)
  direction: FriendRequestDirection = 'incoming';
}
