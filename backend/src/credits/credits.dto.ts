import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { singleLine } from '../common/utils/string';

export class BuyCreditsDto {
  @IsUUID()
  packId!: string;

  @IsUUID()
  clientId!: string;
}

export class CreditPackDto {
  @IsInt() @Min(1) @Max(10_000)
  credits!: number;

  @IsInt() @Min(0) @Max(10_000_000)
  priceCents!: number;

  /** Free for now. The price is kept for later. */
  @IsOptional() @IsBoolean()
  isFree?: boolean;

  /** A higher price, shown crossed out. 0: none. */
  @IsOptional() @IsInt() @Min(0) @Max(10_000_000)
  compareCents?: number;
}

export class UpdateCreditPackDto {
  @IsOptional() @IsInt() @Min(1) @Max(10_000)
  credits?: number;

  @IsOptional() @IsInt() @Min(0) @Max(10_000_000)
  priceCents?: number;

  @IsOptional() @IsBoolean()
  isFree?: boolean;

  @IsOptional() @IsInt() @Min(0) @Max(10_000_000)
  compareCents?: number;

  @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class GrantCreditsDto {
  @IsInt() @Min(1) @Max(1000)
  credits!: number;

  @Transform(singleLine)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
