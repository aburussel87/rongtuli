-- Who lets new uploads through: nobody (straight to public), staff, or the AI detector with staff behind it.
CREATE TYPE "ArtworkCheck" AS ENUM ('AUTO', 'STAFF', 'AI');

ALTER TABLE "site_settings" ADD COLUMN "artwork_check" "ArtworkCheck" NOT NULL DEFAULT 'AUTO';
-- From this many percent on, the AI's answer goes to staff.
ALTER TABLE "site_settings" ADD COLUMN "ai_limit_percent" INTEGER NOT NULL DEFAULT 50;

-- Who has a waiting artwork now, and what the detector said about its pictures (0 to 100).
ALTER TABLE "artworks" ADD COLUMN "waiting_for" "ArtworkCheck";
ALTER TABLE "artworks" ADD COLUMN "ai_percent" INTEGER;
ALTER TABLE "artworks" ADD COLUMN "ai_checked_at" TIMESTAMPTZ(3);

UPDATE "artworks" SET "waiting_for" = 'STAFF' WHERE "status" = 'PENDING';
-- Every upload can be checked from now on. What is public already stays public.
UPDATE "artworks" SET "approved_at" = "published_at" WHERE "approved_at" IS NULL AND NOT "ai_generated" AND "published_at" IS NOT NULL AND "status" <> 'PENDING' AND "review_note" IS NULL;
