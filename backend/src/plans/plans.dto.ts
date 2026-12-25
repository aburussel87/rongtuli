import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { trimOrUndefined } from '../common/utils/string';

export class PlansQueryDto extends PaginationQueryDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;
}

export class GrantDaysDto {
  @IsInt()
  @Min(1)
  @Max(366)
  days!: number;
}

export class KeepArtworksDto {
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  artworkIds!: string[];
}
