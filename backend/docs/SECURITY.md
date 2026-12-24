# Security

How the main risks are handled, and where to look in the code.

## Accounts and sessions

- **Members have no passwords.** They sign in with Google (OAuth 2.0 code flow with PKCE, state and nonce; only verified Google emails) or a one-time email code. Codes are 6 random digits, stored hashed in memory, expire after 10 minutes, allow 5 guesses, and can be requested at most once per 30 seconds and 6 times per hour per email. Ten wrong codes lock the email for 15 minutes. The "send code" answer is the same whether or not the email has an account.
- **`OTP_FIXED_CODE` is a testing switch.** While set, every code is that value and no email is sent, so anyone who knows a member's email can sign in as them. The API logs a warning at start-up. Remove it before real members join.
- **Staff use username + password**, never Google or codes (both refuse staff emails), and members can't use the staff login. Staff passwords are bcrypt (cost 12), 12–72 bytes, three character classes, not containing the username. Unknown usernames are compared against a dummy hash so timing doesn't reveal them; staff login is throttled to 5 per minute per IP and ten failures lock the username for 15 minutes.
- New staff and password resets get a random temporary password by email and must replace it before any other API call succeeds. Without a mail provider, the temporary password is returned once to the super admin who created it and is never written to logs.
- Sessions are HS256 JWTs in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production). Each token carries a fingerprint of the password hash and the role, so a password change, reset or role change signs out every session.
- Each token also names a row in `sessions` (one per signed-in device). Logging out deletes the row, so a copied cookie stops working too. Members and staff can see their devices and sign them out; a staff account signed in on the website can't see or end its admin panel sign-ins from there.
- "Trust this device" is off unless ticked. It only makes the sign-in last longer (30 days instead of 7).
- Every request reloads the user: closed, banned or suspended accounts and changed permissions take effect at once.
- The first super admin is created from the command line (`npm create superadmin`). Super admins add further super admins and staff in the panel. The API never lets the last active super admin be demoted, deactivated or deleted.

## Cross-site requests

- Cookie-authenticated writes must carry `X-Requested-With`. Browsers can't add that header cross-site without a CORS preflight, and the CORS allow-list only contains the two panels.
- The panels proxy `/api`, so the cookie is first-party and `SameSite=Lax` applies.
- Return URLs after login are only followed when they are same-site paths. The Google callback always returns to `PUBLIC_SITE_URL`.

## Authorization

- Global guards deny by default. Public routes are marked `@Public()`; staff routes are marked `@Staff()` plus `@RequirePermission(...)`, and staff management `@SuperAdmin()`.
- Roles are `USER` (members), `STAFF` and `SUPER_ADMIN`. Staff can only do what their permissions allow (`backend/src/common/permissions.ts`): reports, members, ban members, artworks, commissions, disputes, decide disputes, orders, refunds, payouts, discount codes, settings, audit log. Super admins have all of them and manage staff.
- Services check ownership on every object (orders, commissions, conversations, files, drafts) and answer 404 rather than 403 to outsiders, so IDs can't be probed.
- Buyers never see the platform fee or the seller's payout; parties never see internal payment references.

## Input and output

- DTOs are validated with whitelisting; unknown properties are rejected. Free text is trimmed, length-limited and stored as plain text (tags stripped); React escapes it on output.
- Uploads are limited in size and count, checked by magic bytes, decoded and re-encoded by `sharp`, so metadata (including GPS) is removed and polyglot files are neutralised.
- Database errors are mapped to safe messages. Stack traces and SQL never reach clients.

## Files and paid content

- Full artwork photos, full-size originals for digital sales and all commission files are stored under `private/` in R2 (or a separate private bucket), streamed through the API only after an ownership or purchase check, with `Cache-Control: private`. Object keys never reach the browser.
- If the public bucket also holds `private/`, anyone who guessed a key could fetch it from the public URL. Keys are random UUIDs, but for defence in depth either set `S3_PRIVATE_BUCKET_NAME` to a bucket with no public access, or add a Cloudflare WAF rule that blocks `/private/*` on the public domain.
- Public previews of paid downloads are downscaled and watermarked.

## Abuse controls

- Global rate limit of 120 requests per minute per IP, with tighter limits on login, signup, password reset, checkout, uploads, comments, messages and reports. Client IPs are only taken from `X-Forwarded-For` when `TRUST_PROXY=true`.
- Members can report artworks, comments, profiles and messages. Every staff action needs a note and is written to the audit log with the actor and IP.

## Live updates

- Sockets need a 60-second ticket from an authenticated request; session tokens are refused on the socket.
- The `Origin` header must be in `CORS_ORIGINS`.
- Events only name what changed; data is always re-fetched over HTTP with the normal checks.
- Sockets are closed when the account's access changes, and after 60 minutes.

## Database

- Row-level security is on for every table, with Supabase's `anon` and `authenticated` roles revoked. Only the API's connection can read data.
- CHECK constraints enforce money and edition invariants even if application code is wrong.

## HTTP headers

- API: `helmet` defaults, plus `no-store` on personal responses.
- Panels: `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a restrictive permissions policy. The admin panel also sends `noindex`.

## Secrets

- `.env*` files are git-ignored except `.env.example`. Keep `JWT_SECRET`, database URLs and the R2 keys (`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`) on the API host only. Nothing secret uses the `NEXT_PUBLIC_` prefix.

## Known gaps before launch

- Payments are a test stub. A real provider must hold funds and verify webhooks.
- No email verification at sign-up and no two-factor sign-in for staff. Both are recommended before launch.
- Socket.io across several API instances needs a Redis adapter or sticky sessions.

Set up a security contact (for example security@yourdomain) before launch and list it on the site.
