-- Monetization policy: editable prices, artist plans, promotions, the jobs board with credits,
-- payment held until both sides confirm, and evidence in cases. Every price starts at zero.

-- CreateEnum
CREATE TYPE "DisputeReason" AS ENUM ('NOT_AS_AGREED', 'NOT_DELIVERED', 'BREAKS_RULES', 'OTHER');

-- CreateEnum
CREATE TYPE "FeePayer" AS ENUM ('BUYER', 'SELLER');

-- CreateEnum
CREATE TYPE "PromotionKind" AS ENUM ('ARTWORK', 'PROFILE', 'JOB', 'AD');

-- CreateEnum
CREATE TYPE "PromotionStatus" AS ENUM ('REVIEW', 'ACTIVE', 'REJECTED', 'REMOVED');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('OPEN', 'FILLED', 'CLOSED', 'REMOVED');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('SENT', 'CHOSEN', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "CreditReason" AS ENUM ('PURCHASE', 'APPLICATION', 'RETURN', 'GRANT');

-- AlterEnum
ALTER TYPE "ReportReason" ADD VALUE 'OFF_PLATFORM';

-- AlterEnum
ALTER TYPE "ReportTarget" ADD VALUE 'JOB';

-- AlterTable
ALTER TABLE "commissions" ADD COLUMN     "buyer_fee_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "confirmed_at" TIMESTAMPTZ(3),
ADD COLUMN     "paid_at" TIMESTAMPTZ(3),
ADD COLUMN     "paid_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "payment_fee_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "payment_ref" VARCHAR(100);

-- AlterTable
ALTER TABLE "disputes" ADD COLUMN     "decision_due_at" TIMESTAMPTZ(3),
ADD COLUMN     "evidence_due_at" TIMESTAMPTZ(3),
ADD COLUMN     "kind" "DisputeReason" NOT NULL DEFAULT 'OTHER';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "buyer_fee_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "confirmed_at" TIMESTAMPTZ(3),
ADD COLUMN     "payment_fee_cents" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "job_credits" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "selling_paused_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "dispute_evidence" (
    "id" UUID NOT NULL,
    "dispute_id" UUID NOT NULL,
    "author_id" UUID,
    "body" VARCHAR(3000) NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispute_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_files" (
    "id" UUID NOT NULL,
    "evidence_id" UUID NOT NULL,
    "kind" "MessageAttachmentKind" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "path" VARCHAR(300) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,

    CONSTRAINT "evidence_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "launched_at" TIMESTAMPTZ(3),
    "free_months" INTEGER NOT NULL DEFAULT 2,
    "monthly_cents" INTEGER NOT NULL DEFAULT 0,
    "monthly_from" TIMESTAMPTZ(3),
    "grace_days" INTEGER NOT NULL DEFAULT 7,
    "artwork_day_cents" INTEGER NOT NULL DEFAULT 0,
    "profile_day_cents" INTEGER NOT NULL DEFAULT 0,
    "job_day_cents" INTEGER NOT NULL DEFAULT 0,
    "ad_day_cents" INTEGER NOT NULL DEFAULT 0,
    "protect_fee_bps" INTEGER NOT NULL DEFAULT 0,
    "protect_fee_payer" "FeePayer" NOT NULL DEFAULT 'BUYER',
    "payment_fee_bps" INTEGER NOT NULL DEFAULT 0,
    "payment_fee_payer" "FeePayer" NOT NULL DEFAULT 'BUYER',
    "auto_confirm_days" INTEGER NOT NULL DEFAULT 7,
    "evidence_days" INTEGER NOT NULL DEFAULT 3,
    "decision_days" INTEGER NOT NULL DEFAULT 7,
    "credits_per_application" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artist_plans" (
    "user_id" UUID NOT NULL,
    "paid_until" TIMESTAMPTZ(3),
    "billing_day" INTEGER,
    "cancelled_at" TIMESTAMPTZ(3),
    "reminded" VARCHAR(40),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "artist_plans_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "plan_payments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "period_start" TIMESTAMPTZ(3) NOT NULL,
    "period_end" TIMESTAMPTZ(3) NOT NULL,
    "payment_ref" VARCHAR(100),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_packs" (
    "id" UUID NOT NULL,
    "credits" INTEGER NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "credit_packs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_entries" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" "CreditReason" NOT NULL,
    "amount_cents" INTEGER NOT NULL DEFAULT 0,
    "pack_id" UUID,
    "job_id" UUID,
    "client_id" UUID,
    "payment_ref" VARCHAR(100),
    "note" VARCHAR(200),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_posts" (
    "id" UUID NOT NULL,
    "poster_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(4000) NOT NULL,
    "category" "ArtworkCategory" NOT NULL,
    "budget_min_cents" INTEGER NOT NULL,
    "budget_max_cents" INTEGER NOT NULL,
    "deadline" DATE NOT NULL,
    "max_applications" INTEGER NOT NULL DEFAULT 20,
    "status" "JobStatus" NOT NULL DEFAULT 'OPEN',
    "removed_note" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "job_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_applications" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "artist_id" UUID NOT NULL,
    "message" VARCHAR(2000) NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "due_date" DATE NOT NULL,
    "credits_used" INTEGER NOT NULL DEFAULT 0,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'SENT',
    "commission_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "job_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "kind" "PromotionKind" NOT NULL,
    "status" "PromotionStatus" NOT NULL DEFAULT 'ACTIVE',
    "artwork_id" UUID,
    "job_id" UUID,
    "company" VARCHAR(80),
    "headline" VARCHAR(90),
    "body" VARCHAR(200),
    "link_url" VARCHAR(500),
    "image_path" VARCHAR(300),
    "image_url" VARCHAR(500),
    "days" INTEGER NOT NULL,
    "total_cents" INTEGER NOT NULL,
    "refund_cents" INTEGER NOT NULL DEFAULT 0,
    "payment_ref" VARCHAR(100),
    "starts_at" TIMESTAMPTZ(3),
    "ends_at" TIMESTAMPTZ(3),
    "staff_note" VARCHAR(1000),
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dispute_evidence_dispute_id_created_at_idx" ON "dispute_evidence"("dispute_id", "created_at");

-- CreateIndex
CREATE INDEX "dispute_evidence_author_id_idx" ON "dispute_evidence"("author_id");

-- CreateIndex
CREATE INDEX "evidence_files_evidence_id_position_idx" ON "evidence_files"("evidence_id", "position");

-- CreateIndex
CREATE INDEX "artist_plans_paid_until_idx" ON "artist_plans"("paid_until");

-- CreateIndex
CREATE INDEX "plan_payments_created_at_idx" ON "plan_payments"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "plan_payments_user_id_period_start_key" ON "plan_payments"("user_id", "period_start");

-- CreateIndex
CREATE UNIQUE INDEX "credit_entries_client_id_key" ON "credit_entries"("client_id");

-- CreateIndex
CREATE INDEX "credit_entries_user_id_created_at_idx" ON "credit_entries"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "credit_entries_pack_id_idx" ON "credit_entries"("pack_id");

-- CreateIndex
CREATE INDEX "credit_entries_job_id_idx" ON "credit_entries"("job_id");

-- CreateIndex
CREATE INDEX "job_posts_status_created_at_idx" ON "job_posts"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "job_posts_poster_id_created_at_idx" ON "job_posts"("poster_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "job_posts_category_status_idx" ON "job_posts"("category", "status");

-- CreateIndex
CREATE UNIQUE INDEX "job_applications_commission_id_key" ON "job_applications"("commission_id");

-- CreateIndex
CREATE INDEX "job_applications_artist_id_created_at_idx" ON "job_applications"("artist_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "job_applications_job_id_artist_id_key" ON "job_applications"("job_id", "artist_id");

-- CreateIndex
CREATE INDEX "promotions_status_ends_at_idx" ON "promotions"("status", "ends_at");

-- CreateIndex
CREATE INDEX "promotions_owner_id_created_at_idx" ON "promotions"("owner_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "promotions_artwork_id_idx" ON "promotions"("artwork_id");

-- CreateIndex
CREATE INDEX "promotions_job_id_idx" ON "promotions"("job_id");

-- AddForeignKey
ALTER TABLE "dispute_evidence" ADD CONSTRAINT "dispute_evidence_dispute_id_fkey" FOREIGN KEY ("dispute_id") REFERENCES "disputes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute_evidence" ADD CONSTRAINT "dispute_evidence_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_files" ADD CONSTRAINT "evidence_files_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "dispute_evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_plans" ADD CONSTRAINT "artist_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_payments" ADD CONSTRAINT "plan_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_entries" ADD CONSTRAINT "credit_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_entries" ADD CONSTRAINT "credit_entries_pack_id_fkey" FOREIGN KEY ("pack_id") REFERENCES "credit_packs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_entries" ADD CONSTRAINT "credit_entries_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_posts" ADD CONSTRAINT "job_posts_poster_id_fkey" FOREIGN KEY ("poster_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_artist_id_fkey" FOREIGN KEY ("artist_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_commission_id_fkey" FOREIGN KEY ("commission_id") REFERENCES "commissions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "artworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ───────────── Rules the database keeps itself ─────────────
ALTER TABLE "pricing" ADD CONSTRAINT "pricing_single_row" CHECK ("id" = 1);
ALTER TABLE "pricing" ADD CONSTRAINT "pricing_ranges" CHECK (
  "free_months" BETWEEN 0 AND 24 AND "monthly_cents" >= 0 AND "grace_days" BETWEEN 0 AND 60
  AND "artwork_day_cents" >= 0 AND "profile_day_cents" >= 0 AND "job_day_cents" >= 0 AND "ad_day_cents" >= 0
  AND "protect_fee_bps" BETWEEN 0 AND 3000 AND "payment_fee_bps" BETWEEN 0 AND 1000
  AND "auto_confirm_days" BETWEEN 1 AND 60 AND "evidence_days" BETWEEN 1 AND 60 AND "decision_days" BETWEEN 1 AND 60
  AND "credits_per_application" BETWEEN 0 AND 100
);
ALTER TABLE "users" ADD CONSTRAINT "users_job_credits_nonneg" CHECK ("job_credits" >= 0);
ALTER TABLE "credit_packs" ADD CONSTRAINT "credit_packs_ranges" CHECK ("credits" > 0 AND "price_cents" >= 0);
ALTER TABLE "job_posts" ADD CONSTRAINT "job_posts_budget" CHECK ("budget_min_cents" >= 0 AND "budget_max_cents" >= "budget_min_cents");
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_ranges" CHECK ("days" > 0 AND "total_cents" >= 0 AND "refund_cents" BETWEEN 0 AND "total_cents");
ALTER TABLE "artist_plans" ADD CONSTRAINT "artist_plans_billing_day" CHECK ("billing_day" IS NULL OR "billing_day" BETWEEN 1 AND 31);

INSERT INTO "pricing" ("id", "updated_at") VALUES (1, now()) ON CONFLICT DO NOTHING;

-- ───────────── Existing records ─────────────
UPDATE "orders" SET "confirmed_at" = COALESCE("delivered_at", "updated_at") WHERE "status" = 'COMPLETED';

-- Commissions under way were paid half up front; the rest is asked for when the buyer confirms.
UPDATE "commissions" SET
  "paid_cents" = CASE WHEN "deposit_paid_at" IS NOT NULL THEN COALESCE("deposit_cents", 0) ELSE 0 END
               + CASE WHEN "balance_paid_at" IS NOT NULL THEN COALESCE("balance_cents", 0) ELSE 0 END,
  "paid_at" = "deposit_paid_at",
  "confirmed_at" = CASE WHEN "status" = 'COMPLETED' THEN COALESCE("balance_paid_at", "updated_at") END;

-- ───────────── Closed to the public API roles (see 20261217000100_supabase_rls) ─────────────
ALTER TABLE "pricing" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "artist_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plan_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_packs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "job_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "job_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "promotions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dispute_evidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "evidence_files" ENABLE ROW LEVEL SECURITY;
