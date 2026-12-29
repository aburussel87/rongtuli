import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ArtworkStatus, CommissionStatus, PayoutStatus, Role } from '@prisma/client';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { trimOrUndefined } from '../common/utils/string';

export class AdminUsersQueryDto extends PaginationQueryDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(['active', 'suspended', 'closed'])
  state?: 'active' | 'suspended' | 'closed';
}

export class ModerateUserDto {
  @IsIn(['WARNING', 'SUSPENSION', 'BAN', 'RESTORE'])
  type!: 'WARNING' | 'SUSPENSION' | 'BAN' | 'RESTORE';

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}

export class AdminArtworksQueryDto extends PaginationQueryDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsEnum(ArtworkStatus)
  status?: ArtworkStatus;
}

export class ApproveArtworkDto {
  /** The pictures the staff member looked at. */
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  pictures!: string[];
}

export class NoteDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  note!: string;
}

/** The eleven commission statuses in the five groups staff look for. */
export const COMMISSION_GROUPS = {
  requests: ['REQUESTED', 'QUOTED'],
  working: ['ACCEPTED', 'IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS', 'FINAL_PREVIEW'],
  cases: ['DISPUTED'],
  confirmed: ['COMPLETED'],
  stopped: ['CANCELLED', 'DECLINED'],
} satisfies Record<string, CommissionStatus[]>;

export class AdminCommissionsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(Object.keys(COMMISSION_GROUPS))
  group?: keyof typeof COMMISSION_GROUPS;
}

export class AdminPayoutsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(PayoutStatus)
  status?: PayoutStatus;
}

export class DiscountCodeDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9_-]{3,40}$/, { message: 'Codes use 3–40 letters, numbers, dashes or underscores' })
  code!: string;

  @IsInt()
  @Min(1)
  @Max(90)
  percentOff!: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}

export class UpdateDiscountCodeDto extends PartialType(DiscountCodeDto) {}
