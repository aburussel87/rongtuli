-- Jobs and commissions are for something to hold or for a digital original, have a time frame, and earn experience.

CREATE TYPE "CommissionForm" AS ENUM ('HARD_COPY', 'DIGITAL');
CREATE TYPE "ExtensionStatus" AS ENUM ('ASKED', 'GRANTED', 'REFUSED');
CREATE TYPE "ExperienceKind" AS ENUM ('FINISHED', 'ON_TIME', 'INCOMPLETE');

ALTER TABLE "commissions"
    -- Null: from before there was a difference. Those end with a plain file.
    ADD COLUMN "form" "CommissionForm",
    ADD COLUMN "delivery_days" INTEGER NOT NULL DEFAULT 0,
    -- The due date without the delivery days. Null: from before there was a time frame, so it never runs out.
    ADD COLUMN "work_due_date" DATE,
    ADD COLUMN "ship_name" VARCHAR(100),
    ADD COLUMN "ship_street" VARCHAR(200),
    ADD COLUMN "ship_city" VARCHAR(100),
    ADD COLUMN "ship_postcode" VARCHAR(20),
    ADD COLUMN "ship_country" VARCHAR(60),
    ADD COLUMN "carrier" VARCHAR(60),
    ADD COLUMN "tracking_number" VARCHAR(100),
    ADD COLUMN "handed_in_at" TIMESTAMPTZ(3),
    ADD COLUMN "shipped_at" TIMESTAMPTZ(3),
    ADD COLUMN "reminded_at" TIMESTAMPTZ(3),
    ADD COLUMN "incomplete_at" TIMESTAMPTZ(3),
    ADD CONSTRAINT "commissions_delivery_days_check" CHECK ("delivery_days" >= 0);
CREATE INDEX "commissions_status_work_due_date_idx" ON "commissions"("status", "work_due_date");

ALTER TABLE "job_posts"
    ADD COLUMN "form" "CommissionForm",
    ADD COLUMN "needed_by" DATE;
ALTER TABLE "job_applications"
    ADD COLUMN "delivery_days" INTEGER NOT NULL DEFAULT 0,
    ADD CONSTRAINT "job_applications_delivery_days_check" CHECK ("delivery_days" >= 0);

-- More time: asked for by the artist, or given by the buyer without being asked.
CREATE TABLE "commission_extensions" (
    "id" UUID NOT NULL,
    "commission_id" UUID NOT NULL,
    "days" INTEGER NOT NULL,
    "reason" VARCHAR(500),
    "status" "ExtensionStatus" NOT NULL DEFAULT 'ASKED',
    "answered_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commission_extensions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "commission_extensions_days_check" CHECK ("days" > 0)
);
CREATE INDEX "commission_extensions_commission_id_created_at_idx" ON "commission_extensions"("commission_id", "created_at");
CREATE UNIQUE INDEX "commission_extensions_one_open" ON "commission_extensions"("commission_id") WHERE "status" = 'ASKED';
ALTER TABLE "commission_extensions" ADD CONSTRAINT "commission_extensions_commission_id_fkey" FOREIGN KEY ("commission_id") REFERENCES "commissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "commission_extensions" ENABLE ROW LEVEL SECURITY;

-- What an artist gained and lost with commissions. The sum is on their profile.
CREATE TABLE "experience_entries" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "commission_id" UUID NOT NULL,
    "kind" "ExperienceKind" NOT NULL,
    "points" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "experience_entries_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "experience_entries_commission_id_kind_key" ON "experience_entries"("commission_id", "kind");
CREATE INDEX "experience_entries_user_id_idx" ON "experience_entries"("user_id");
ALTER TABLE "experience_entries" ADD CONSTRAINT "experience_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "experience_entries" ADD CONSTRAINT "experience_entries_commission_id_fkey" FOREIGN KEY ("commission_id") REFERENCES "commissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "experience_entries" ENABLE ROW LEVEL SECURITY;

-- What was finished before counts too.
INSERT INTO "experience_entries" ("id", "user_id", "commission_id", "kind", "points", "created_at")
SELECT gen_random_uuid(), "artist_id", "id", 'FINISHED', 100, COALESCE("confirmed_at", "updated_at")
FROM "commissions" WHERE "status" = 'COMPLETED' AND "artist_id" IS NOT NULL AND COALESCE("refund_cents", 0) = 0;

-- A locked original, and its transfer, can belong to a commission instead of an artwork and its order.
ALTER TABLE "originals" ALTER COLUMN "artwork_id" DROP NOT NULL, ADD COLUMN "commission_id" UUID;
ALTER TABLE "originals"
    ADD CONSTRAINT "originals_commission_id_fkey" FOREIGN KEY ("commission_id") REFERENCES "commissions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "originals_one_work_check" CHECK (num_nonnulls("artwork_id", "commission_id") = 1);
CREATE UNIQUE INDEX "originals_commission_id_key" ON "originals"("commission_id");

ALTER TABLE "ownership_transfers" ALTER COLUMN "order_id" DROP NOT NULL, ADD COLUMN "commission_id" UUID;
ALTER TABLE "ownership_transfers"
    ADD CONSTRAINT "ownership_transfers_commission_id_fkey" FOREIGN KEY ("commission_id") REFERENCES "commissions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "ownership_transfers_one_sale_check" CHECK (num_nonnulls("order_id", "commission_id") = 1);
CREATE UNIQUE INDEX "ownership_transfers_commission_id_key" ON "ownership_transfers"("commission_id");
