import { FeePayer } from '@prisma/client';
import { IsEnum, IsInt, IsISO8601, IsOptional, Max, Min, ValidateIf } from 'class-validator';

const MAX_PRICE = 10_000_000;

/** Any subset of the prices. Money in cents, fees in hundredths of a percent. */
export class UpdatePricingDto {
  /** null clears it: Tulio counts as not launched, so no plan is charged. */
  @ValidateIf((o: UpdatePricingDto) => o.launchedAt !== undefined && o.launchedAt !== null)
  @IsISO8601({ strict: true })
  launchedAt?: string | null;

  @IsOptional() @IsInt() @Min(0) @Max(24)
  freeMonths?: number;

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
