-- Addresses chosen step by step or on a map: division, district, area, lines and the pin.
-- The ship_* columns stay filled with the same address as text, for receipts and older apps.
ALTER TABLE "artworks" ADD COLUMN "ships_from_place" JSONB;
ALTER TABLE "orders" ADD COLUMN "ship_place" JSONB;
ALTER TABLE "commissions" ADD COLUMN "ship_place" JSONB;
