-- Push notifications (Firebase Cloud Messaging): devices per member and what each member wants pushed.

ALTER TABLE "users"
  ADD COLUMN "push_messages" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "push_orders" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "push_social" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "push_devices" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "token" TEXT NOT NULL,
  "user_agent" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "push_devices_token_key" ON "push_devices"("token");
CREATE INDEX "push_devices_user_id_idx" ON "push_devices"("user_id");

ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same lockdown as every other table (see 20261217000100_supabase_rls).
ALTER TABLE "push_devices" ENABLE ROW LEVEL SECURITY;
