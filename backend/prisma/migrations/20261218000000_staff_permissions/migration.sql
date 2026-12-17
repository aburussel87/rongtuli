-- Staff accounts with per-person permissions replace the MODERATOR / ADMIN roles.

ALTER TABLE "users"
  ADD COLUMN "phone" VARCHAR(20),
  ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "must_change_password" BOOLEAN NOT NULL DEFAULT false;

-- Carry over what existing moderators and admins could do.
UPDATE "users" SET "permissions" = ARRAY['reports','members','artworks','commissions','disputes']
  WHERE "role" = 'MODERATOR';
UPDATE "users" SET "permissions" = ARRAY['reports','members','members.ban','artworks','commissions','disputes','disputes.decide','orders','orders.refund','payouts','discounts','settings']
  WHERE "role" = 'ADMIN';

CREATE TYPE "Role_new" AS ENUM ('USER', 'STAFF', 'SUPER_ADMIN');
ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "role" TYPE "Role_new"
  USING (CASE WHEN "role"::text IN ('MODERATOR', 'ADMIN') THEN 'STAFF' ELSE "role"::text END)::"Role_new";
DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";
ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'USER';
