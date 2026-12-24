-- Chat: editing a sent message, "delivered" ticks, and safe re-sending after a lost connection.
ALTER TABLE "messages"
  ADD COLUMN "client_id" UUID,
  ADD COLUMN "edited_at" TIMESTAMPTZ(3);

-- The browser's own id for a message: sending the same one again never stores it twice.
CREATE UNIQUE INDEX "messages_sender_id_client_id_key" ON "messages"("sender_id", "client_id");

ALTER TABLE "conversation_participants" ADD COLUMN "last_delivered_at" TIMESTAMPTZ(3);
