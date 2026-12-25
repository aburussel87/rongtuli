import { MarkCorner, Watermark } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Settings to try out before saving. Sent as a form, so numbers arrive as text. */
export class PicturePreviewDto {
  @Type(() => Number)
  @IsInt()
  @Min(600)
  @Max(2000)
  displaySize!: number;

  @Type(() => Number)
  @IsInt()
  @Min(40)
  @Max(95)
  displayQuality!: number;

  @IsEnum(Watermark)
  watermark!: Watermark;

  @Type(() => Number)
  @IsInt()
  @Min(50)
  @Max(200)
  markStrength!: number;

  @IsEnum(MarkCorner)
  markCorner!: MarkCorner;

  /** Sold as a paid download: visitors get the marked preview. */
  @Transform(({ obj }: { obj: { paid?: unknown } }) => obj.paid === true || obj.paid === 'true')
  @IsBoolean()
  paid!: boolean;

  /** A picture already uploaded, instead of a file. */
  @IsOptional()
  @IsUUID()
  imageId?: string;
}
