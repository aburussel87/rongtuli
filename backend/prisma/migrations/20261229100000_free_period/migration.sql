-- One free period for everything, with a start and an end, instead of a launch day and free months
-- for the artist plan alone.
ALTER TABLE "pricing"
  ADD COLUMN "free_from" TIMESTAMPTZ(3),
  ADD COLUMN "free_until" TIMESTAMPTZ(3);

UPDATE "pricing" SET "free_from" = "launched_at", "free_until" = "launched_at" + make_interval(months => "free_months")
WHERE "launched_at" IS NOT NULL AND "free_months" > 0;

ALTER TABLE "pricing" DROP CONSTRAINT "pricing_ranges";
ALTER TABLE "pricing" DROP COLUMN "launched_at", DROP COLUMN "free_months";

ALTER TABLE "pricing" ADD CONSTRAINT "pricing_ranges" CHECK (
  "monthly_cents" >= 0 AND "grace_days" BETWEEN 0 AND 60
  AND "artwork_day_cents" >= 0 AND "profile_day_cents" >= 0 AND "job_day_cents" >= 0 AND "ad_day_cents" >= 0
  AND "protect_fee_bps" BETWEEN 0 AND 3000 AND "payment_fee_bps" BETWEEN 0 AND 1000
  AND "auto_confirm_days" BETWEEN 1 AND 60 AND "evidence_days" BETWEEN 1 AND 60 AND "decision_days" BETWEEN 1 AND 60
  AND "credits_per_application" BETWEEN 0 AND 100
);
ALTER TABLE "pricing" ADD CONSTRAINT "pricing_free_period" CHECK (
  ("free_from" IS NULL) = ("free_until" IS NULL) AND ("free_from" IS NULL OR "free_from" < "free_until")
);
