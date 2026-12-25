-- More choice in how visitors see a picture: compression, and how strong and where the watermark is.
-- The defaults are what every picture has been made with so far, so none has to be made again.
CREATE TYPE "MarkCorner" AS ENUM ('BOTTOM_RIGHT', 'BOTTOM_LEFT', 'TOP_RIGHT', 'TOP_LEFT');

ALTER TABLE "artworks"
  ADD COLUMN "display_quality" INTEGER NOT NULL DEFAULT 84,
  ADD COLUMN "mark_strength" INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN "mark_corner" "MarkCorner" NOT NULL DEFAULT 'BOTTOM_RIGHT';

ALTER TABLE "artworks" ADD CONSTRAINT "artworks_picture_settings" CHECK (
  "display_quality" BETWEEN 40 AND 95 AND "mark_strength" BETWEEN 50 AND 200
);
