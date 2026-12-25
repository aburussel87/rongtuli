-- "Already compressed": the artist prepared the picture, so it is shown as it is.
ALTER TABLE "artworks" ADD COLUMN "display_as_is" BOOLEAN NOT NULL DEFAULT false;
