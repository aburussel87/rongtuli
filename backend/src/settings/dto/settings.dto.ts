import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  platformFeePercent?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  commissionFeePercent?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  payoutDelayDays?: number;

  /** Banner shown at the top of the website; empty string clears it. */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(300)
  announcement?: string;
}
