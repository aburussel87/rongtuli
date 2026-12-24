-- How an artwork's pictures are shown: size, watermark, and whether visitors may download them.
CREATE TYPE "Watermark" AS ENUM ('NONE', 'SIGNATURE', 'CENTRE', 'TILED');

ALTER TABLE "artworks"
  ADD COLUMN "display_size" INTEGER NOT NULL DEFAULT 1600,
  ADD COLUMN "watermark" "Watermark" NOT NULL DEFAULT 'SIGNATURE',
  ADD COLUMN "free_download" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "artwork_images"
  ADD COLUMN "master_path" VARCHAR(300),
  ADD COLUMN "rendition" VARCHAR(60);

-- Work already on the site keeps the look it has: up to 2000 px without a mark, or the marked
-- preview (1200 px, or up to 1500 px tall for the demo work) when it was uploaded with a paid download.
UPDATE "artworks" SET "display_size" = 2000, "watermark" = 'NONE';
UPDATE "artwork_images" i
SET "rendition" = CASE
  WHEN EXISTS (SELECT 1 FROM "listings" l WHERE l."artwork_id" = i."artwork_id" AND l."type" = 'DIGITAL' AND l."is_active")
    AND greatest(i."width", i."height") <= 1500 THEN '1200:TILED'
  ELSE '2000:NONE'
END;
