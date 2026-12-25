import { FeePayer } from '@prisma/client';
import { IsEnum, IsInt, IsISO8601, IsOptional, Max, Min, ValidateIf } from 'class-validator';

const MAX_PRICE = 10_000_000;

/** Any subset of the prices. Money in paisa, fees in hundredths of a percent. */
export class UpdatePricingDto {
  /** The free period. null clears it; both ends or neither. */
  @ValidateIf((o: UpdatePricingDto) => o.freeFrom !== undefined && o.freeFrom !== null)
  @IsISO8601({ strict: true })
  freeFrom?: string | null;

  @ValidateIf((o: UpdatePricingDto) => o.freeUntil !== undefined && o.freeUntil !== null)
  @IsISO8601({ strict: true })
  freeUntil?: string | null;

  @IsOptional() @IsInt() @Min(0) @Max(MAX_PRICE)
  monthlyCents?: number;

  @IsOptional() @IsInt() @Min(0) @Max(60)
  graceDays?: number;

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

  @IsOptional() @IsEnum(FeePayer)
  protectFeePayer?: FeePayer;

  @IsOptional() @IsInt() @Min(0) @Max(1000)
  paymentFeeBps?: number;

  @IsOptional() @IsEnum(FeePayer)
  paymentFeePayer?: FeePayer;

  @IsOptional() @IsInt() @Min(1) @Max(60)
  autoConfirmDays?: number;

  @IsOptional() @IsInt() @Min(1) @Max(60)
  evidenceDays?: number;

  @IsOptional() @IsInt() @Min(1) @Max(60)
  decisionDays?: number;

  @IsOptional() @IsInt() @Min(0) @Max(100)
  creditsPerApplication?: number;
}
