import { ArtworkCategory, PromotionStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, IsUrl, IsUUID, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { singleLine, trimOrUndefined } from '../common/utils/string';

export const MAX_DAYS = 30;

export class PromoteDto {
  @IsIn(['ARTWORK', 'PROFILE', 'JOB'])
  kind!: 'ARTWORK' | 'PROFILE' | 'JOB';

  /** The artwork or job; left out for a profile. */
  @ValidateIf((o: PromoteDto) => o.kind !== 'PROFILE')
  @IsUUID()
  targetId?: string;

  @IsInt() @Min(1) @Max(MAX_DAYS)
  days!: number;
}

/** Sent as a form, together with the picture. */
export class CreateAdDto {
  @Transform(singleLine)
  @IsString() @MinLength(2) @MaxLength(80)
  company!: string;

  @Transform(singleLine)
  @IsString() @MinLength(5) @MaxLength(90)
  headline!: string;

  @Transform(singleLine)
  @IsOptional() @IsString() @MaxLength(200)
  body?: string;

  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'The link must start with https://' })
  @MaxLength(500)
  linkUrl!: string;

  @Type(() => Number)
  @IsInt() @Min(1) @Max(MAX_DAYS)
  days!: number;
}

export const PLACEMENTS = ['feed', 'explore', 'jobs'] as const;
export type Placement = (typeof PLACEMENTS)[number];

export class PlacementQueryDto {
  @IsIn(PLACEMENTS)
  placement!: Placement;

  @IsOptional() @IsEnum(ArtworkCategory)
  category?: ArtworkCategory;

  @Transform(trimOrUndefined)
  @IsOptional() @IsString() @MaxLength(100)
  q?: string;
}

export class AdminPromotionsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsEnum(PromotionStatus)
  status?: PromotionStatus;
}

export class StopPromotionDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @MinLength(3) @MaxLength(1000)
  note!: string;

  /** Give back the unused days. The policy doesn't require it for ads that break the rules. */
  @IsOptional() @IsBoolean()
  refund?: boolean;
}
