import { Transform } from 'class-transformer';
import { ArrayUnique, IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { lower, singleLine } from '../../common/utils/string';
import { ALL_PERMISSIONS, type Permission } from '../../common/permissions';

export const STAFF_KINDS = ['STAFF', 'SUPER_ADMIN'] as const;
export type StaffKind = (typeof STAFF_KINDS)[number];

const trimPhone = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value);

export class CreateStaffDto {
  @Transform(lower)
  @IsString()
  @Matches(/^[a-z0-9](?:[a-z0-9._]{1,28})[a-z0-9]$/, { message: 'Username must be 3–30 letters, numbers, dots or underscores' })
  username!: string;

  /** Full name. */
  @Transform(singleLine)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  displayName!: string;

  /** Where the username and temporary password are sent. */
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email!: string;

  @Transform(trimPhone)
  @IsString()
  @Matches(/^\+?\d{7,15}$/, { message: 'Enter a phone number with 7–15 digits, optionally starting with +' })
  phone!: string;

  @IsIn(STAFF_KINDS)
  role!: StaffKind;

  /** Staff only. Leave out to use the default set. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_PERMISSIONS, { each: true })
  permissions?: Permission[];
}

export class UpdateStaffDto {
  @Transform(singleLine)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  displayName?: string;

  @Transform(lower)
  @IsOptional()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email?: string;

  @Transform(trimPhone)
  @IsOptional()
  @Matches(/^\+?\d{7,15}$/, { message: 'Enter a phone number with 7–15 digits, optionally starting with +' })
  phone?: string;

  @IsOptional()
  @IsIn(STAFF_KINDS)
  role?: StaffKind;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_PERMISSIONS, { each: true })
  permissions?: Permission[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
