import { Transform } from 'class-transformer';
import { ArtworkCheck } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateSettingsDto {
  /** Banner shown at the top of the website; empty string clears it. */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(300)
  announcement?: string;

  /** Who lets new uploads through. */
  @IsOptional()
  @IsEnum(ArtworkCheck)
  artworkCheck?: ArtworkCheck;

  /** From this many percent on, the AI's answer goes to staff. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  aiLimitPercent?: number;
}
