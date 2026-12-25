import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { IntendedUse } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { lower, singleLine, trimOrUndefined } from '../../common/utils/string';

export class CreateCommissionDto {
  @Transform(lower)
  @IsString()
  @Matches(/^[a-z0-9._]{3,30}$/)
  artistUsername!: string;

  @IsUUID()
  packageId!: string;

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

  @IsISO8601({ strict: true })
  dueDate!: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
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
