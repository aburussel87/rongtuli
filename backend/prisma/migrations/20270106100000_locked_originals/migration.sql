-- Digital originals locked on the member's device (crypto/PROTOCOL.md). Nothing here can open one.

-- A member's public keys. Replaced keys stay: old signatures are checked with them.
CREATE TABLE "member_keys" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "public_x" CHAR(43) NOT NULL,
    "public_ed" CHAR(43) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retired_at" TIMESTAMPTZ(3),
    CONSTRAINT "member_keys_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "member_keys_user_id_idx" ON "member_keys"("user_id");
CREATE UNIQUE INDEX "member_keys_one_active" ON "member_keys"("user_id") WHERE "retired_at" IS NULL;
CREATE UNIQUE INDEX "member_keys_public_x_key" ON "member_keys"("public_x");
CREATE UNIQUE INDEX "member_keys_public_ed_key" ON "member_keys"("public_ed");
ALTER TABLE "member_keys" ADD CONSTRAINT "member_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The private keys, locked with a recovery key only the member has.
CREATE TABLE "key_backups" (
    "key_id" UUID NOT NULL,
    "sealed" VARCHAR(400) NOT NULL,
    -- Goes up with every new recovery key, so an old backup can't be put back.
    "number" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "key_backups_pkey" PRIMARY KEY ("key_id")
);
ALTER TABLE "key_backups" ADD CONSTRAINT "key_backups_key_id_fkey" FOREIGN KEY ("key_id") REFERENCES "member_keys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "originals" (
    -- Chosen by the device: it is part of what is locked and signed.
    "id" UUID NOT NULL,
    "artwork_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "format" INTEGER NOT NULL DEFAULT 1,
    "path" VARCHAR(300) NOT NULL,
    "size" INTEGER NOT NULL,
    "file_hash" CHAR(64) NOT NULL,
    "lock" VARCHAR(200) NOT NULL,
    "about" VARCHAR(2000) NOT NULL,
    -- Of the proof of the artwork key. The key itself is never sent.
    "proof_hash" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "originals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "originals_size_check" CHECK ("size" > 0)
);
CREATE UNIQUE INDEX "originals_artwork_id_key" ON "originals"("artwork_id");
CREATE INDEX "originals_owner_id_idx" ON "originals"("owner_id");
ALTER TABLE "originals" ADD CONSTRAINT "originals_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "artworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "originals" ADD CONSTRAINT "originals_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A secret sealed for one member's account keys.
CREATE TABLE "key_envelopes" (
    "original_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "key_id" UUID NOT NULL,
    "sealed" VARCHAR(400) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "key_envelopes_pkey" PRIMARY KEY ("original_id", "user_id")
);
CREATE INDEX "key_envelopes_user_id_idx" ON "key_envelopes"("user_id");
CREATE INDEX "key_envelopes_key_id_idx" ON "key_envelopes"("key_id");
ALTER TABLE "key_envelopes" ADD CONSTRAINT "key_envelopes_original_id_fkey" FOREIGN KEY ("original_id") REFERENCES "originals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "key_envelopes" ADD CONSTRAINT "key_envelopes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "key_envelopes" ADD CONSTRAINT "key_envelopes_key_id_fkey" FOREIGN KEY ("key_id") REFERENCES "member_keys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Who owned it, one signed line after another.
CREATE TYPE "OwnershipEvent" AS ENUM ('CREATED', 'TRANSFERRED');
CREATE TABLE "ownership_records" (
    "id" UUID NOT NULL,
    "original_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "event" "OwnershipEvent" NOT NULL,
    "from_id" UUID,
    "to_id" UUID,
    "signer_key_id" UUID,
    "statement" VARCHAR(1000) NOT NULL,
    "signature" CHAR(86) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ownership_records_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ownership_records_original_id_number_key" ON "ownership_records"("original_id", "number");
CREATE INDEX "ownership_records_from_id_idx" ON "ownership_records"("from_id");
CREATE INDEX "ownership_records_to_id_idx" ON "ownership_records"("to_id");
ALTER TABLE "ownership_records" ADD CONSTRAINT "ownership_records_original_id_fkey" FOREIGN KEY ("original_id") REFERENCES "originals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ownership_records" ADD CONSTRAINT "ownership_records_from_id_fkey" FOREIGN KEY ("from_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ownership_records" ADD CONSTRAINT "ownership_records_to_id_fkey" FOREIGN KEY ("to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ownership_records" ADD CONSTRAINT "ownership_records_signer_key_id_fkey" FOREIGN KEY ("signer_key_id") REFERENCES "member_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Only the API reads these tables.
ALTER TABLE "member_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "key_backups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "originals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "key_envelopes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ownership_records" ENABLE ROW LEVEL SECURITY;
