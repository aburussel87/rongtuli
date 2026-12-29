import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { OrderStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PlaceDto } from '../../places/dto/place.dto';
import { lower, singleLine, trimOrUndefined } from '../../common/utils/string';

export class CartAddDto {
  @IsUUID()
  listingId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  quantity?: number;
}

export class CartUpdateDto {
  @IsInt()
  @Min(1)
  @Max(20)
  quantity!: number;
}

export class CheckoutItemDto {
  @IsUUID()
  listingId!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  quantity!: number;
}

const typed = (a: ShippingAddressDto) => !a.place;

export class ShippingAddressDto {
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ValidateIf(typed)
  @Transform(singleLine)
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  street?: string;

  @ValidateIf(typed)
  @Transform(singleLine)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  city?: string;

  @ValidateIf(typed)
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  postcode?: string;

  @ValidateIf(typed)
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  country?: string;

  /** Chosen step by step or on the map. The four above are for older apps, which send text. */
  @IsOptional()
  @ValidateNested()
  @Type(() => PlaceDto)
  place?: PlaceDto;
}

export class QuoteDto {
  /** "Buy now" items. Omit to check out the whole cart. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => CheckoutItemDto)
  items?: CheckoutItemDto[];

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() || undefined : value))
  @IsOptional()
  @IsString()
  @MaxLength(40)
  discountCode?: string;
}

export class CheckoutDto extends QuoteDto {
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  contactEmail!: string;

  /** Required when any item ships physically. */
  @IsOptional()
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shipping?: ShippingAddressDto;
}

export class OrdersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;
}

export class ShipOrderDto {
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  carrier!: string;

  @Transform(singleLine)
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  trackingNumber!: string;
}

export class CancelDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @Transform(singleLine)
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  body!: string;
}
