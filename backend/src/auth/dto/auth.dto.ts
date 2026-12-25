import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { lower, singleLine } from '../../common/utils/string';

// ── Members ──

export class SendEmailCodeDto {
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email!: string;
}

export class VerifyEmailCodeDto {
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/\s+/g, '') : value))
  @IsString()
  @Matches(/^\d{4,8}$/, { message: 'Enter the code from the email' })
  code!: string;

  /** "Trust this device": stay signed in for longer. */
  @IsOptional()
  @IsBoolean()
  trust?: boolean;
}

export class FinishSignupDto {
  @Transform(lower)
  @IsString()
  @Matches(/^[a-z0-9](?:[a-z0-9._]{1,28})[a-z0-9]$/, {
    message: 'Username must be 3–30 characters: letters, numbers, dots and underscores',
  })
  username!: string;

  @Transform(singleLine)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  displayName!: string;
}

export class GoogleStartQueryDto {
  /** Where to go on the website after signing in. Must be a path on the site. */
  @IsOptional()
  @IsString()
  @MaxLength(300)
  next?: string;

  /** "Trust this device": stay signed in for longer. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  trust?: boolean;

  /** From the phone app: the S256 challenge of a secret it keeps. The answer then goes to the app. */
  @IsOptional()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  app?: string;
}

export class GoogleAppDto {
  /** What came back to the app from the browser. */
  @IsString()
  @MaxLength(2000)
  code!: string;

  /** The secret behind the challenge. Only the app that started the sign-in has it. */
  @Matches(/^[A-Za-z0-9_-]{43,128}$/)
  verifier!: string;

  @IsOptional()
  @IsBoolean()
  trust?: boolean;
}

// ── Staff ──

export class StaffLoginDto {
  /** Username or email address. */
  @Transform(lower)
  @IsString()
  @MinLength(3)
  @MaxLength(254)
  login!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password!: string;

  /** "Trust this device": stay signed in for longer. */
  @IsOptional()
  @IsBoolean()
  trust?: boolean;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(200)
  currentPassword!: string;

  @IsString()
  @MinLength(12, { message: 'Use at least 12 characters' })
  @MaxLength(72)
  newPassword!: string;
}

export class ConfirmAdultDto {
  /** Terms: buying, selling and commissioning need you to be 18 or older. */
  @IsBoolean()
  @Equals(true, { message: 'You must be 18 or older to buy, sell or commission' })
  confirm!: boolean;
}
