-- Digital originals change hands (crypto/PROTOCOL.md): paid orders, chat requests and view-only sharing.

ALTER TYPE "OwnershipEvent" ADD VALUE 'RETURNED';

-- A refund puts the old owner back without anybody's signature. Buyers sign that they accepted.
ALTER TABLE "ownership_records" ALTER COLUMN "signature" DROP NOT NULL;
ALTER TABLE "ownership_records"
    ADD COLUMN "accept_key_id" UUID,
    ADD COLUMN "accept_statement" VARCHAR(1000),
    ADD COLUMN "accept_signature" CHAR(86);
ALTER TABLE "ownership_records" ADD CONSTRAINT "ownership_records_accept_key_id_fkey" FOREIGN KEY ("accept_key_id") REFERENCES "member_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TYPE "TransferStatus" AS ENUM ('WAITING', 'OFFERED', 'ACCEPTED', 'CANCELLED', 'RETURNED');
CREATE TABLE "ownership_transfers" (
    "id" UUID NOT NULL,
    "original_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "from_id" UUID,
    "to_id" UUID,
    "status" "TransferStatus" NOT NULL DEFAULT 'WAITING',
    -- The file key, sealed on the seller's device for this key of the buyer.
    "sealed" VARCHAR(400),
    "to_key_id" UUID,
    "signer_key_id" UUID,
    "statement" VARCHAR(1000),
    "signature" CHAR(86),
    "offered_at" TIMESTAMPTZ(3),
    "accepted_at" TIMESTAMPTZ(3),
    -- The seller's own lock, kept until the payment is released: a refund puts it back.
    "old_lock" VARCHAR(200),
    "old_proof_hash" CHAR(64),
    "old_sealed" VARCHAR(400),
    "old_key_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ownership_transfers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ownership_transfers_offer_check" CHECK ("status" NOT IN ('OFFERED', 'ACCEPTED') OR ("sealed" IS NOT NULL AND "statement" IS NOT NULL AND "signature" IS NOT NULL))
);
CREATE UNIQUE INDEX "ownership_transfers_order_id_key" ON "ownership_transfers"("order_id");
CREATE INDEX "ownership_transfers_original_id_idx" ON "ownership_transfers"("original_id");
CREATE INDEX "ownership_transfers_from_id_idx" ON "ownership_transfers"("from_id");
CREATE INDEX "ownership_transfers_to_id_idx" ON "ownership_transfers"("to_id");
-- One buyer at a time, whatever the listings say.
CREATE UNIQUE INDEX "ownership_transfers_one_open" ON "ownership_transfers"("original_id") WHERE "status" IN ('WAITING', 'OFFERED');
ALTER TABLE "ownership_transfers" ADD CONSTRAINT "ownership_transfers_original_id_fkey" FOREIGN KEY ("original_id") REFERENCES "originals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ownership_transfers" ADD CONSTRAINT "ownership_transfers_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ownership_transfers" ADD CONSTRAINT "ownership_transfers_from_id_fkey" FOREIGN KEY ("from_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ownership_transfers" ADD CONSTRAINT "ownership_transfers_to_id_fkey" FOREIGN KEY ("to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ownership_transfers" ADD CONSTRAINT "ownership_transfers_to_key_id_fkey" FOREIGN KEY ("to_key_id") REFERENCES "member_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ownership_transfers" ADD CONSTRAINT "ownership_transfers_signer_key_id_fkey" FOREIGN KEY ("signer_key_id") REFERENCES "member_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Members the owner lets look at an original. Taking it back removes the row.
CREATE TABLE "original_viewers" (
    "original_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "key_id" UUID NOT NULL,
    "sealed" VARCHAR(400) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "original_viewers_pkey" PRIMARY KEY ("original_id", "user_id")
);
CREATE INDEX "original_viewers_user_id_idx" ON "original_viewers"("user_id");
CREATE INDEX "original_viewers_key_id_idx" ON "original_viewers"("key_id");
ALTER TABLE "original_viewers" ADD CONSTRAINT "original_viewers_original_id_fkey" FOREIGN KEY ("original_id") REFERENCES "originals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "original_viewers" ADD CONSTRAINT "original_viewers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "original_viewers" ADD CONSTRAINT "original_viewers_key_id_fkey" FOREIGN KEY ("key_id") REFERENCES "member_keys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A price for one buyer only. Such a listing is never active, so nobody else sees it.
ALTER TABLE "listings" ADD COLUMN "reserved_for_id" UUID;
ALTER TABLE "listings" ADD CONSTRAINT "listings_reserved_for_id_fkey" FOREIGN KEY ("reserved_for_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "listings_reserved_for_id_idx" ON "listings"("reserved_for_id");

-- "I'd like to own this", asked in a chat.
CREATE TYPE "RequestStatus" AS ENUM ('OPEN', 'PRICED', 'DECLINED', 'WITHDRAWN', 'PAID');
CREATE TABLE "ownership_requests" (
    "id" UUID NOT NULL,
    "artwork_id" UUID NOT NULL,
    "buyer_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'OPEN',
    "listing_id" UUID,
    "order_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ownership_requests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ownership_requests_message_id_key" ON "ownership_requests"("message_id");
CREATE UNIQUE INDEX "ownership_requests_one_open" ON "ownership_requests"("artwork_id", "buyer_id") WHERE "status" IN ('OPEN', 'PRICED');
CREATE INDEX "ownership_requests_artwork_id_idx" ON "ownership_requests"("artwork_id");
CREATE INDEX "ownership_requests_buyer_id_idx" ON "ownership_requests"("buyer_id");
CREATE INDEX "ownership_requests_owner_id_idx" ON "ownership_requests"("owner_id");
CREATE INDEX "ownership_requests_listing_id_idx" ON "ownership_requests"("listing_id");
CREATE INDEX "ownership_requests_order_id_idx" ON "ownership_requests"("order_id");
ALTER TABLE "ownership_requests" ADD CONSTRAINT "ownership_requests_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "artworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ownership_requests" ADD CONSTRAINT "ownership_requests_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ownership_requests" ADD CONSTRAINT "ownership_requests_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ownership_requests" ADD CONSTRAINT "ownership_requests_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ownership_requests" ADD CONSTRAINT "ownership_requests_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ownership_requests" ADD CONSTRAINT "ownership_requests_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A locked original has one owner, so it can be sold once.
UPDATE "listings" l SET "edition_size" = l."sold_count" + 1
FROM "originals" o WHERE o."artwork_id" = l."artwork_id" AND l."type" = 'DIGITAL' AND l."edition_size" IS NULL;

-- Only the API reads these tables.
ALTER TABLE "ownership_transfers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "original_viewers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ownership_requests" ENABLE ROW LEVEL SECURITY;
