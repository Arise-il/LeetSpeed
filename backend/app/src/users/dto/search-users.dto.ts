import { IsOptional, IsString, MaxLength } from "class-validator"
import { PaginationQueryDto } from "../../common/dto/pagination-query.dto.js"

export class SearchUsersDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  search?: string;
}
