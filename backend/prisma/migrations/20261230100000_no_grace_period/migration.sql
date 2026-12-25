-- No extra days after a missed plan payment. Staff can still allow some at /prices.
ALTER TABLE "pricing" ALTER COLUMN "grace_days" SET DEFAULT 0;
UPDATE "pricing" SET "grace_days" = 0;
