import { IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min } from 'class-validator';

const PUBLIC_KEY = /^[\w-]{43}$/;
const SIGNATURE = /^[\w-]{86}$/;
const BASE64URL = /^[\w-]+$/;
const HASH = /^[0-9a-f]{64}$/;

export class NewKeysDto {
  @Matches(PUBLIC_KEY)
  publicX!: string;

  @Matches(PUBLIC_KEY)
  publicEd!: string;

  /** The private keys, locked with the member's recovery key. */
  @Matches(BASE64URL)
  @MaxLength(400)
  backup!: string;

  @Matches(SIGNATURE)
  signature!: string;
}

export class ReplaceKeysDto extends NewKeysDto {
  @IsString()
  @Length(4, 10)
  code!: string;
}

export class NewBackupDto {
  @Matches(BASE64URL)
  @MaxLength(400)
  backup!: string;

  @IsInt()
  @Min(2)
  number!: number;

  @Matches(SIGNATURE)
  signature!: string;
}

export class NewOriginalDto {
  @IsUUID()
  id!: string;

  @Matches(BASE64URL)
  @MaxLength(200)
  lock!: string;

  @Matches(BASE64URL)
  @MaxLength(2000)
  about!: string;

  @Matches(BASE64URL)
  @MaxLength(400)
  envelope!: string;

  @Matches(HASH)
  proofHash!: string;

  @Matches(SIGNATURE)
  signature!: string;
}

export class ProofDto {
  @Matches(PUBLIC_KEY)
  proof!: string;
}

export class NewEnvelopeDto extends ProofDto {
  @Matches(BASE64URL)
  @MaxLength(400)
  envelope!: string;
}

/** The file key, sealed for the public key `toX`. */
export class OfferDto {
  @Matches(PUBLIC_KEY)
  toX!: string;

  @Matches(BASE64URL)
  @MaxLength(400)
  sealed!: string;

  @Matches(SIGNATURE)
  signature!: string;
}

export class AcceptDto {
  @Matches(BASE64URL)
  @MaxLength(200)
  lock!: string;

  @Matches(BASE64URL)
  @MaxLength(400)
  envelope!: string;

  @Matches(HASH)
  proofHash!: string;

  @Matches(SIGNATURE)
  signature!: string;
}

export class ShareDto {
  @IsUUID()
  userId!: string;

  @Matches(PUBLIC_KEY)
  toX!: string;

  @Matches(BASE64URL)
  @MaxLength(400)
  sealed!: string;
}

export class UsernameDto {
  @IsString()
  @Length(1, 60)
  username!: string;
}

export class AskDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class PriceDto {
  @IsInt()
  @Min(1_000)
  @Max(100_000_000)
  priceCents!: number;
}
