-- Pictures are handed out by the API instead of the public bucket (see src/artworks/picture-url.ts).
-- Orders first: they are matched by the old address.
CREATE TEMP TABLE picture_address ON COMMIT DROP AS
SELECT i."id", i."artwork_id", i."url" AS old_url,
  '/api/pictures/' || i."id" || '/' || coalesce(replace(substring(i."path" from '(\d{4}/\d{2}/[0-9a-f-]{36})\.\w+$'), '/', '-'), 'v1') ||
  CASE WHEN a."free_download" AND NOT EXISTS (
    SELECT 1 FROM "listings" l WHERE l."artwork_id" = a."id" AND l."type" = 'DIGITAL' AND l."is_active"
  ) THEN '.webp' ELSE '' END AS new_url
FROM "artwork_images" i JOIN "artworks" a ON a."id" = i."artwork_id";

UPDATE "order_items" o SET "image_url" = p.new_url FROM picture_address p WHERE o."artwork_id" = p."artwork_id" AND o."image_url" = p.old_url;
UPDATE "artwork_images" i SET "url" = p.new_url FROM picture_address p WHERE i."id" = p."id";
