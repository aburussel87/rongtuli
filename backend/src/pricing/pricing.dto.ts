import { FeePayer } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsISO8601, IsOptional, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
import type { ChargeKey } from './charges';

const MAX_PRICE = 10_000_000;

/** What each thing costs. Money in paisa, fees in hundredths of a percent. */
export class ChargesDto implements Partial<Record<ChargeKey, number>> {
  @IsOptional() @IsInt() @Min(0) @Max(MAX_PRICE)
  monthlyCents?: number;

  @IsOptional() @IsInt() @Min(0) @Max(MAX_PRICE)
  artworkDayCents?: number;

  @IsOptional() @IsInt() @Min(0) @Max(MAX_PRICE)
  profileDayCents?: number;

  @IsOptional() @IsInt() @Min(0) @Max(MAX_PRICE)
  jobDayCents?: number;

  @IsOptional() @IsInt() @Min(0) @Max(MAX_PRICE)
  adDayCents?: number;

  @IsOptional() @IsInt() @Min(0) @Max(3000)
  protectFeeBps?: number;

  @IsOptional() @IsInt() @Min(0) @Max(1000)
  paymentFeeBps?: number;

  @IsOptional() @IsInt() @Min(0) @Max(100)
  creditsPerApplication?: number;
}

/** Which charges are free on their own. */
export class FreeChargesDto implements Partial<Record<ChargeKey, boolean>> {
  @IsOptional() @IsBoolean()
  monthlyCents?: boolean;

  @IsOptional() @IsBoolean()
  artworkDayCents?: boolean;

  @IsOptional() @IsBoolean()
  profileDayCents?: boolean;

  @IsOptional() @IsBoolean()
  jobDayCents?: boolean;

  @IsOptional() @IsBoolean()
  adDayCents?: boolean;

  @IsOptional() @IsBoolean()
  protectFeeBps?: boolean;

  @IsOptional() @IsBoolean()
  paymentFeeBps?: boolean;

  @IsOptional() @IsBoolean()
  creditsPerApplication?: boolean;
}

/** Any subset of the prices. */
export class UpdatePricingDto extends ChargesDto {
  /** Free without a free period. The price is kept for later. */
  @IsOptional() @ValidateNested() @Type(() => FreeChargesDto)
  free?: FreeChargesDto;

  /** Higher prices, shown crossed out beside the real ones. 0 takes one away. */
  @IsOptional() @ValidateNested() @Type(() => ChargesDto)
  compare?: ChargesDto;

  /** The free period. null clears it; both ends or neither. */
  @ValidateIf((o: UpdatePricingDto) => o.freeFrom !== undefined && o.freeFrom !== null)
  @IsISO8601({ strict: true })
  freeFrom?: string | null;

  @ValidateIf((o: UpdatePricingDto) => o.freeUntil !== undefined && o.freeUntil !== null)
  @IsISO8601({ strict: true })
  freeUntil?: string | null;

  @IsOptional() @IsInt() @Min(0) @Max(60)
  graceDays?: number;

  @IsOptional() @IsEnum(FeePayer)
  protectFeePayer?: FeePayer;

  @IsOptional() @IsEnum(FeePayer)
  paymentFeePayer?: FeePayer;

  @IsOptional() @IsInt() @Min(1) @Max(60)
  autoConfirmDays?: number;

  @IsOptional() @IsInt() @Min(1) @Max(60)
  evidenceDays?: number;

  @IsOptional() @IsInt() @Min(1) @Max(60)
  decisionDays?: number;
}
