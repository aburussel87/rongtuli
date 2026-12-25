import { MarkCorner, Watermark } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Forms send text, and any text would count as true. */
const yes = (key: string) => ({ obj }: { obj: Record<string, unknown> }) => obj[key] === true || obj[key] === 'true';

/** Settings to try out before saving. Sent as a form, so numbers arrive as text. */
export class PicturePreviewDto {
  @Transform(yes('displayAsIs'))
  @IsBoolean()
  displayAsIs!: boolean;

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
  @Transform(yes('paid'))
  @IsBoolean()
  paid!: boolean;

  /** A picture already uploaded, instead of a file. */
  @IsOptional()
  @IsUUID()
  imageId?: string;
}
