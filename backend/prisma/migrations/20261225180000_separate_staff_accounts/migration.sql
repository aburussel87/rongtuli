-- Website members and admin panel staff are separate accounts: the same email or username may be
-- used once in each. Until now one row served both, so a staff member using the website did so as
-- their staff account, which public pages hide.

DROP INDEX "users_email_key";
DROP INDEX "users_username_key";
CREATE UNIQUE INDEX "users_email_role_key" ON "users"("email", "role");
CREATE UNIQUE INDEX "users_username_role_key" ON "users"("username", "role");

-- Staff accounts that were used on the website are split in two. The existing row becomes the member
-- (it keeps the profile, messages, follows and orders). A new row takes the staff role, password,
-- permissions and history.
CREATE TEMP TABLE "split" ON COMMIT DROP AS
SELECT u."id" AS "member_id", gen_random_uuid() AS "staff_id"
FROM "users" u
WHERE u."role" <> 'USER'
  AND (
    u."avatar_url" IS NOT NULL OR u."banner_url" IS NOT NULL OR u."bio" IS NOT NULL
    OR EXISTS (SELECT 1 FROM "artworks" x WHERE x."artist_id" = u."id")
    OR EXISTS (SELECT 1 FROM "commission_packages" x WHERE x."artist_id" = u."id")
    OR EXISTS (SELECT 1 FROM "follows" x WHERE u."id" IN (x."follower_id", x."followee_id"))
    OR EXISTS (SELECT 1 FROM "likes" x WHERE x."user_id" = u."id")
    OR EXISTS (SELECT 1 FROM "saves" x WHERE x."user_id" = u."id")
    OR EXISTS (SELECT 1 FROM "comments" x WHERE x."author_id" = u."id")
    OR EXISTS (SELECT 1 FROM "cart_items" x WHERE x."user_id" = u."id")
    OR EXISTS (SELECT 1 FROM "orders" x WHERE u."id" IN (x."buyer_id", x."seller_id"))
    OR EXISTS (SELECT 1 FROM "commissions" x WHERE u."id" IN (x."buyer_id", x."artist_id"))
    OR EXISTS (SELECT 1 FROM "reviews" x WHERE u."id" IN (x."author_id", x."artist_id"))
    OR EXISTS (SELECT 1 FROM "reports" x WHERE x."reporter_id" = u."id")
    OR EXISTS (SELECT 1 FROM "conversation_participants" x WHERE x."user_id" = u."id")
  );

-- Everyone affected signs in again, once in each place.
DELETE FROM "push_devices" WHERE "user_id" IN (SELECT "member_id" FROM "split");
DELETE FROM "sessions" WHERE "user_id" IN (SELECT "member_id" FROM "split");
DELETE FROM "password_reset_tokens" WHERE "user_id" IN (SELECT "member_id" FROM "split");

-- Taken out first, so the staff copy can use the same email, username and role.
CREATE TEMP TABLE "staff_copy" ON COMMIT DROP AS
SELECT s."staff_id", u.* FROM "users" u JOIN "split" s ON s."member_id" = u."id";

UPDATE "users" u
SET "role" = 'USER',
    "password_hash" = '!member:' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    "permissions" = '{}',
    "phone" = NULL,
    "must_change_password" = false,
    "updated_at" = CURRENT_TIMESTAMP
FROM "split" s
WHERE u."id" = s."member_id";

INSERT INTO "users" ("id", "email", "username", "password_hash", "display_name", "role", "is_active", "phone",
                     "permissions", "must_change_password", "adult_confirmed_at", "suspended_until", "last_login_at",
                     "created_at", "updated_at")
SELECT "staff_id", "email", "username", "password_hash", "display_name", "role", "is_active", "phone",
       "permissions", "must_change_password", "adult_confirmed_at", "suspended_until", "last_login_at",
       "created_at", CURRENT_TIMESTAMP
FROM "staff_copy";

-- What they did as staff follows the staff account.
UPDATE "activity_logs" x SET "user_id" = s."staff_id" FROM "split" s WHERE x."user_id" = s."member_id";
UPDATE "reports" x SET "resolved_by_id" = s."staff_id" FROM "split" s WHERE x."resolved_by_id" = s."member_id";
UPDATE "disputes" x SET "decided_by_id" = s."staff_id" FROM "split" s WHERE x."decided_by_id" = s."member_id";
UPDATE "moderation_actions" x SET "actor_id" = s."staff_id" FROM "split" s WHERE x."actor_id" = s."member_id";
