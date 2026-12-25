-- Charges set free one by one, by name ("jobDayCents"). Their price is kept for later.
ALTER TABLE "pricing" ADD COLUMN "free_charges" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
-- The higher price shown crossed out beside each charge: {"jobDayCents": 7000}.
ALTER TABLE "pricing" ADD COLUMN "compare_prices" JSONB NOT NULL DEFAULT '{}';

-- The same two for each credit pack.
ALTER TABLE "credit_packs" ADD COLUMN "is_free" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "credit_packs" ADD COLUMN "compare_cents" INTEGER NOT NULL DEFAULT 0;
