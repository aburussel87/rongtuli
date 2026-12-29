import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { CommissionForm, IntendedUse } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { lower, singleLine, trimOrUndefined } from '../../common/utils/string';
import { ShippingAddressDto } from '../../shop/dto/shop.dto';
import { MAX_EXTENSION_DAYS } from '../rules';

export class CreateCommissionDto {
  @Transform(lower)
  @IsString()
  @Matches(/^[a-z0-9._]{3,30}$/)
  artistUsername!: string;

  @IsUUID()
  packageId!: string;

  /** Older app versions don't ask. */
  @IsOptional()
  @IsEnum(CommissionForm)
  form?: CommissionForm;

  /** Short name for the piece, e.g. "Biscuit" → "Pet portrait: Biscuit". */
  @Transform(singleLine)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  subject?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(10, { message: 'Tell the artist a little more (at least 10 characters)' })
  @MaxLength(3000)
  brief!: string;

  @IsEnum(IntendedUse)
  intendedUse!: IntendedUse;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsISO8601({ strict: true })
  neededBy?: string;

  @IsOptional()
  @IsInt()
  @Min(1_000)
  @Max(100_000_000)
  budgetCents?: number;
}

export class QuoteCommissionDto {
  @IsInt()
  @Min(5_000)
  @Max(100_000_000)
  quoteCents!: number;

  /** The day the buyer has it. */
  @IsISO8601({ strict: true })
  dueDate!: string;

  /** Of a hard copy: these come off the time to work. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  deliveryDays?: number;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class PayCommissionDto {
  /** Needed for a hard copy. */
  @IsOptional()
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shipping?: ShippingAddressDto;
}

/** With the photo of a finished hard copy. */
export class SentDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  carrier?: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  trackingNumber?: string;
}

/** The artist asks for more time, or the buyer gives it. */
export class MoreTimeDto {
  @IsInt()
  @Min(1)
  @Max(MAX_EXTENSION_DAYS)
  days!: number;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AnswerDto {
  @IsBoolean()
  grant!: boolean;
}

export class ReasonDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ChangesDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  note!: string;
}

export class CommissionsQueryDto extends PaginationQueryDto {
  /** buyer: commissions I asked for; artist: commissions I'm making. */
  @IsOptional()
  @IsIn(['buyer', 'artist'])
  role: 'buyer' | 'artist' = 'buyer';

  /** requests: waiting for a reply; active: in progress; done: finished, declined or cancelled. */
  @IsOptional()
  @IsIn(['requests', 'active', 'done'])
  group?: 'requests' | 'active' | 'done';
}
