-- Digital work waits here until staff have checked that it isn't AI-generated.
ALTER TYPE "ArtworkStatus" ADD VALUE 'PENDING';

-- The artist says it is AI-generated: labelled, and needs no check.
ALTER TABLE "artworks" ADD COLUMN "ai_generated" BOOLEAN NOT NULL DEFAULT false;
-- When staff approved it, when it was last sent to them, and why it was turned down.
ALTER TABLE "artworks" ADD COLUMN "approved_at" TIMESTAMPTZ(3);
ALTER TABLE "artworks" ADD COLUMN "submitted_at" TIMESTAMPTZ(3);
ALTER TABLE "artworks" ADD COLUMN "review_note" VARCHAR(1000);

-- AI-generated work has no "I made this myself" confirmation.
ALTER TABLE "artworks" ALTER COLUMN "human_made_confirmed_at" DROP NOT NULL;

-- Digital work that was already published stays public.
UPDATE "artworks" SET "approved_at" = "published_at" WHERE "made_how" = 'DIGITAL_BY_ME' AND "published_at" IS NOT NULL;
