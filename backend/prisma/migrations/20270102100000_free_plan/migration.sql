-- Without a paid plan an artist keeps 5 artworks, shown and for sale; the rest wait until they pay.
ALTER TABLE "artworks" ADD COLUMN "hidden_by_plan" BOOLEAN NOT NULL DEFAULT false;
-- When the artist chose which 5 stay. Only once, until they pay again.
ALTER TABLE "artist_plans" ADD COLUMN "kept_at" TIMESTAMPTZ(3);

-- Artists paused under the old rule go through the new one at the next check (within 5 minutes).
UPDATE "users" SET "selling_paused_at" = NULL WHERE "selling_paused_at" IS NOT NULL;
UPDATE "artist_plans" SET "reminded" = NULL WHERE "reminded" LIKE 'paused:%';
