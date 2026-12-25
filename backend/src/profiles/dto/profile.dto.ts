import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { singleLine, trimOrUndefined } from '../../common/utils/string';

export class UpdateProfileDto {
  @Transform(singleLine)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  displayName?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(80)
  location?: string;

  /** "Taking commissions" toggle in the studio. */
  @IsOptional()
  @IsBoolean()
  commissionsOpen?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  commissionSlots?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(14)
  commissionReplyDays?: number;
}

export class CommissionPackageDto {
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  description?: string;

  @IsInt()
  @Min(5_000)
  @Max(100_000_000)
  priceCents!: number;

  @IsInt()
  @Min(1)
  @Max(365)
  turnaroundDays!: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCommissionPackageDto extends PartialType(CommissionPackageDto) {}

export class ArtistWorksQueryDto extends PaginationQueryDto {
  /** works: everything published; for-sale: only work with something available to buy. */
  @IsOptional()
  @IsIn(['works', 'for-sale'])
  tab: 'works' | 'for-sale' = 'works';
}

export class PeopleSearchDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().slice(0, 60) : value))
  @IsString()
  q!: string;
}

export class ArtistsQueryDto extends PaginationQueryDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  commissionsOpen?: boolean;
}
