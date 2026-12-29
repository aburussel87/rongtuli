import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

const toBool = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class EnvironmentVariables {
  @IsIn(['development', 'production', 'test'])
  NODE_ENV: 'development' | 'production' | 'test' = 'development';

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 4000;

  @Transform(toBool)
  @IsBoolean()
  TRUST_PROXY = false;

  @IsString()
  @MinLength(10)
  DATABASE_URL!: string;

  @IsOptional()
  @IsString()
  DIRECT_URL?: string;

  @IsString()
  @MinLength(32, { message: 'JWT_SECRET must be at least 32 characters' })
  JWT_SECRET!: string;

  /** How long a sign-in lasts. */
  @IsString()
  JWT_EXPIRES_IN = '7d';

  /** How long a sign-in lasts when "Trust this device" is ticked. */
  @IsString()
  TRUSTED_DEVICE_EXPIRES_IN = '30d';

  @IsString()
  AUTH_COOKIE_NAME = 'rt_session';

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  COOKIE_DOMAIN?: string;

  @IsString()
  CORS_ORIGINS = 'http://localhost:3000,http://localhost:3001';

  @IsUrl({ require_tld: false })
  PUBLIC_SITE_URL = 'http://localhost:3000';

  @IsUrl({ require_tld: false })
  PUBLIC_API_URL = 'http://localhost:4000';

  // ---- Image storage: Cloudflare R2 (S3-compatible). Nothing is stored on local disk. ----
  @IsString()
  S3_ACCESS_KEY_ID!: string;

  @IsString()
  S3_SECRET_ACCESS_KEY!: string;

  /** Bucket for public images (artworks, avatars, banners). */
  @IsString()
  S3_BUCKET_NAME!: string;

  /** Optional separate bucket for paid and commission files. Without it they go under private/ in the main bucket. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  S3_PRIVATE_BUCKET_NAME?: string;

  /** Cloudflare Worker that hands out artwork pictures (worker/). Without it this API does. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsUrl({ require_tld: false })
  PICTURES_URL?: string;

  /** Shared with the Worker. Required with PICTURES_URL. */
  @ValidateIf((e: EnvironmentVariables) => !!e.PICTURES_URL)
  @IsString()
  @MinLength(32)
  PICTURES_SIGNING_KEY?: string;

  /** https://<account id>.r2.cloudflarestorage.com */
  @IsUrl({ require_tld: false })
  S3_ENDPOINT!: string;

  @IsString()
  S3_REGION = 'auto';

  /** Public base URL of the bucket: an r2.dev URL or a custom domain such as https://images.tulio.bd */
  @IsUrl({ require_tld: false })
  S3_PUBLIC_URL!: string;

  /** Not used by the API (the endpoint already names the account); accepted so one env file serves every tool. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  S3_ACCOUNT_ID?: string;

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  MAX_IMAGE_SIZE_MB = 25;

  @IsIn(['log', 'resend'])
  MAIL_DRIVER: 'log' | 'resend' = 'log';

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  RESEND_API_KEY?: string;

  @IsString()
  MAIL_FROM = 'Tulio <no-reply@example.com>';

  /** Where replies to our emails go, e.g. support@tulio.bd. Unset: replies go to MAIL_FROM. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  MAIL_REPLY_TO?: string;

  /**
   * Firebase service account (Project settings → Service accounts → Generate new private key):
   * the JSON file's contents, or base64 of them. Unset: push notifications are off.
   */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  FIREBASE_SERVICE_ACCOUNT?: string;

  /**
   * Cloudflare API token with the "Workers AI" permission, for search by meaning (free up to a daily
   * limit). Uses the same Cloudflare account as R2. Unset: search matches text only.
   */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  CLOUDFLARE_AI_TOKEN?: string;

  /** The AI picture detector (tulio_image_detector/service.py). Unset: uploads that need it go to staff. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsUrl({ require_tld: false })
  AI_DETECTOR_URL?: string;

  /** Shared with the detector. Required with AI_DETECTOR_URL. */
  @ValidateIf((e: EnvironmentVariables) => !!e.AI_DETECTOR_URL)
  @IsString()
  @MinLength(24)
  AI_DETECTOR_TOKEN?: string;

  /** Database connections per API instance (Prisma pool). */
  @Transform(({ value }) => (value === undefined || value === '' ? 10 : Number(value)))
  @IsInt()
  @Min(2)
  @Max(50)
  DB_POOL_SIZE = 10;

  /** Seconds a request waits for a free database connection before failing. */
  @Transform(({ value }) => (value === undefined || value === '' ? 20 : Number(value)))
  @IsInt()
  @Min(5)
  @Max(60)
  DB_POOL_TIMEOUT_SEC = 20;

  /** Admin panel URL, used in the welcome email sent to new staff. */
  @IsUrl({ require_tld: false, require_protocol: true })
  ADMIN_PANEL_URL = 'http://localhost:3001';

  // ── Member sign-in ──
  /** Google OAuth "Web application" client. Leave both empty to hide the Google button. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  GOOGLE_CLIENT_ID?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  GOOGLE_CLIENT_SECRET?: string;

  /**
   * TEMPORARY: when set, every email sign-in code is this value and no email is sent.
   * Remove it once email sending (Resend) is set up, so real random codes are emailed.
   */
  @Transform(emptyToUndefined)
  @IsOptional()
  @Matches(/^\d{4,8}$/, { message: 'OTP_FIXED_CODE must be 4 to 8 digits' })
  OTP_FIXED_CODE?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
    exposeDefaultValues: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  // Cross-field rules class-validator can't express on its own.
  const extra: string[] = [];
  if (!!validated.GOOGLE_CLIENT_ID !== !!validated.GOOGLE_CLIENT_SECRET) {
    extra.push('Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither');
  }
  if (validated.MAIL_DRIVER === 'resend' && !validated.RESEND_API_KEY) {
    extra.push('RESEND_API_KEY is required when MAIL_DRIVER=resend');
  }

  if (errors.length > 0 || extra.length > 0) {
    const lines = [
      ...errors.map((e) => `  - ${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`),
      ...extra.map((m) => `  - ${m}`),
    ];
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return validated;
}

export type AppConfig = EnvironmentVariables;
