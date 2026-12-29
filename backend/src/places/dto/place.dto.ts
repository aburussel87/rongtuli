import { Transform, Type } from 'class-transformer';
import { IsLatitude, IsLongitude, IsNumber, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { singleLine, trimOrUndefined } from '../../common/utils/string';

/** A full address in Bangladesh. Whether the area exists is checked against the place list. */
export class PlaceDto {
  @IsString()
  @MaxLength(40)
  division!: string;

  @IsString()
  @MaxLength(40)
  district!: string;

  @IsString()
  @MaxLength(50)
  area!: string;

  /** Only asked for in Dhaka city. */
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  house?: string;

  @Transform(singleLine)
  @IsString()
  @MinLength(3, { message: 'Fill in the address' })
  @MaxLength(90)
  line1!: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  line2?: string;

  @Transform(trimOrUndefined)
  @IsOptional()
  @Matches(/^\d{4}$/, { message: 'A postcode has 4 digits' })
  postcode?: string;

  /** The pin on the map, both or neither. */
  @ValidateIf((p: PlaceDto) => p.lat != null || p.lng != null)
  @IsLatitude()
  @IsNumber()
  lat?: number;

  @ValidateIf((p: PlaceDto) => p.lat != null || p.lng != null)
  @IsLongitude()
  @IsNumber()
  lng?: number;
}

export class PlaceSearchDto {
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q!: string;
}

export class PlaceAtDto {
  @Type(() => Number)
  @IsLatitude()
  @IsNumber()
  lat!: number;

  @Type(() => Number)
  @IsLongitude()
  @IsNumber()
  lng!: number;
}
