import { IsOptional, IsString, MaxLength } from "class-validator"
import { PaginationQueryDto } from "../../common/dto/pagination-query.dto.js"
import { ApiPropertyOptional } from "@nestjs/swagger";

export class SearchUsersDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'search user' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  search?: string;
}
