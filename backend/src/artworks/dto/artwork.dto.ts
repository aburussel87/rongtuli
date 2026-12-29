import { PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ArtworkCategory, ArtworkStatus, Licence, ListingType, MadeHow, MarkCorner, Watermark } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PlaceDto } from '../../places/dto/place.dto';
import { singleLine, trimOrUndefined } from '../../common/utils/string';

export class ListingInputDto {
  /** Existing listing to update; omit to create a new one. */
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsEnum(ListingType)
  type!: ListingType;

  @Transform(singleLine)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  details?: string;

  /** Price in paisa (৳10 – ৳10,00,000). */
  @IsInt()
  @Min(1_000)
  @Max(100_000_000)
  priceCents!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5_000_000)
  shippingCents?: number;

  /** Prints only: the edition size. Originals are always 1 of 1; digital downloads are unlimited. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  editionSize?: number;

  @IsOptional()
  @IsBoolean()
  commercialLicence?: boolean;

  /** Change-of-mind return window in days; omit for "no change-of-mind returns". */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  returnDays?: number;
}

export class CreateArtworkDto {
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsEnum(ArtworkCategory)
  category!: ArtworkCategory;

  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  medium!: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  size?: string;

  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(2100)
  year?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @Transform(({ value }) =>
    Array.isArray(value)
      ? [...new Set(value.map((t: unknown) => String(t).trim().toLowerCase().replace(/^#/, '')).filter(Boolean))]
      : value,
  )
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  @Matches(/^[\p{L}\p{N} _-]+$/u, { each: true, message: 'Tags may contain letters, numbers, spaces and dashes' })
  tags?: string[];

  /** "How was it made?" (AI policy). */
  @IsEnum(MadeHow)
  madeHow!: MadeHow;

  /** "Is it AI-generated?" Only counts for digital work. */
  @IsOptional()
  @IsBoolean()
  aiGenerated?: boolean;

  /** "I confirm I made this work myself. It is not AI-generated." Needed unless it is. */
  @ValidateIf((o: { aiGenerated?: boolean; humanMadeConfirmed?: boolean }) => !o.aiGenerated)
  @IsBoolean()
  @Equals(true, { message: 'You must confirm you made this work yourself and it is not AI-generated' })
  humanMadeConfirmed?: boolean;

  @IsOptional()
  @IsEnum(Licence)
  licence?: Licence;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  shipsFrom?: string;

  /** The full address. Visitors see its area. Null: takes it away. */
  @IsOptional()
  @ValidateNested()
  @Type(() => PlaceDto)
  shipsFromPlace?: PlaceDto | null;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  shippingDays?: string;

  @IsOptional()
  @IsBoolean()
  allowComments?: boolean;

  @IsOptional()
  @IsBoolean()
  isMature?: boolean;

  /** The artist already compressed or marked the picture: show it as it is. */
  @IsOptional()
  @IsBoolean()
  displayAsIs?: boolean;

  /** Longest side of the pictures visitors see, in pixels. */
  @IsOptional()
  @IsInt()
  @Min(600)
  @Max(2000)
  displaySize?: number;

  @IsOptional()
  @IsEnum(Watermark)
  watermark?: Watermark;

  /** How much the pictures are compressed: lower makes smaller, less useful copies. */
  @IsOptional()
  @IsInt()
  @Min(40)
  @Max(95)
  displayQuality?: number;

  /** Percent of the watermark's normal strength. */
  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(200)
  markStrength?: number;

  @IsOptional()
  @IsEnum(MarkCorner)
  markCorner?: MarkCorner;

  /** Visitors may download the picture as they see it. */
  @IsOptional()
  @IsBoolean()
  freeDownload?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => ListingInputDto)
  listings?: ListingInputDto[];
}

export class UpdateArtworkDto extends PartialType(CreateArtworkDto) {}

export class FeedQueryDto extends PaginationQueryDto {
  /** Names one visit to the feed: the order stays the same for as long as it is sent. */
  @IsOptional()
  @Matches(/^[a-z0-9]{1,24}$/)
  load?: string;

  /** The first 8 characters of the ids of artworks this device already showed, separated by commas. */
  @IsOptional()
  @Matches(/^[0-9a-f]{8}(,[0-9a-f]{8}){0,199}$/)
  seen?: string;
}

export const EXPLORE_SORTS = ['relevance', 'trending', 'newest', 'price_asc', 'price_desc'] as const;

export class ExploreQueryDto extends PaginationQueryDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsEnum(ArtworkCategory)
  category?: ArtworkCategory;

  /** Only works with an available listing of this type. */
  @IsOptional()
  @IsEnum(ListingType)
  type?: ListingType;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPriceCents?: number;

  /** Only artists open for commissions. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  commissionsOpen?: boolean;

  /** Include work marked mature (hidden by default). */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  mature?: boolean;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  tag?: string;

  /** Default: 'relevance' (best match) for a search, otherwise 'trending'. */
  @IsOptional()
  @IsIn(EXPLORE_SORTS)
  sort?: (typeof EXPLORE_SORTS)[number];
}

export class MyArtworksQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ArtworkStatus)
  status?: ArtworkStatus;
}

export class CommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  body!: string;
}
