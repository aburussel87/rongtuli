# Architecture

Three apps share one API:

```
 browser ──► frontend (Next.js, :3000) ──┐  /api/* is proxied        
 browser ──► admin    (Next.js, :3001) ──┼─────────────────────────────► backend (NestJS, :4000) ──► PostgreSQL
 browser ──── WebSocket (socket.io) ─────┘  direct to the API origin                      └──► Cloudflare R2 (images)
```

The panels call the API through their own origin, so the session cookie is first-party and no CORS preflight is involved. Only the live-update socket connects to the API origin directly.

## Backend layout

`src/` has one folder per feature. Each has a controller (HTTP only), a service (rules and data access) and DTOs (validated input).

| Module | Responsibility |
| --- | --- |
| `auth` | Member sign-in (Google, email code), staff sign-in and password change, 18+ confirmation, WebSocket tickets, the global JWT and permission guards |
| `users`, `profiles` | Accounts, public profiles, follows, avatars and banners, commission packages |
| `artworks` | Upload, edit, publish, listings (original, print sizes, digital), feed, explore, likes, saves, comments, paid downloads |
| `shop` | Cart, checkout (one order per seller), orders, shipping, delivery, reviews |
| `commissions` | Request → quote → deposit → sketch review → final preview → balance → files; cancellations |
| `conversations` | Direct and commission messages |
| `payments` | Payment provider boundary. Currently a test provider that never handles card data |
| `payouts` | Seller payout ledger: `PENDING` → `PAID`, `HELD` during disputes, `CANCELLED` on refund |
| `disputes` | Cases on orders and commissions; staff decide full refund, partial refund or release |
| `reports` | Member reports and moderation actions (warning, removal, suspension, ban, restore) |
| `admin`, `admin-users` | Staff endpoints; staff accounts and permissions (super admins only) |
| `audit` | Records every staff change in `activity_logs` |
| `settings` | Fees, payout delay and the site announcement (single row) |
| `storage` | Image checks and re-encoding, watermarks, Cloudflare R2 upload/stream/delete |
| `realtime` | socket.io gateway; tells panels what changed |
| `notifications`, `mail` | In-app notifications; email (log or Resend) |
| `jobs` | Timed work every 5 minutes under a Postgres advisory lock |

### Request pipeline

Every request passes, in order:

1. `helmet`, cookie parsing, JSON body limit 1 MB. Signed-in requests and writes get `Cache-Control: no-store`; anonymous reads may be cached and revalidated.
2. `ClientIpThrottlerGuard`: 120 requests per minute per IP, with tighter limits on sign-in codes (5 per minute), staff login (5 per minute), checkout, uploads, comments, messages and reports.
3. `JwtAuthGuard`: reads the `rt_session` cookie or a Bearer token, reloads the user from the database, and rejects closed or suspended accounts and tokens issued before a password or role change. Staff on a temporary password can only call `@AllowPendingPassword()` routes. Routes marked `@Public()` allow anonymous access but still recognise a signed-in user.
4. `RolesGuard`: `@Staff()`, `@SuperAdmin()` and `@RequirePermission(...)` checks. Roles are `USER`, `STAFF` and `SUPER_ADMIN`; staff hold a list of permissions and `SUPER_ADMIN` passes every check.
5. `ValidationPipe` with whitelisting: unknown fields are rejected.
6. `AuditInterceptor`: for handlers marked `@Audit(...)`, writes an activity log row and tells staff panels to refresh.
7. `PrismaExceptionFilter`: unique violations become 409, missing rows 404, and anything unexpected a generic 500 with no internals.

### Data model

`prisma/schema.prisma` is the source of truth. Points worth knowing:

- Money is stored as integer cents. Orders and order items snapshot titles and prices at purchase.
- `Artwork.priceFromCents` is denormalised from active listings so feeds can sort and filter by price.
- `Listing.soldCount` is incremented atomically with a condition on the edition size, so editions can't oversell.
- Database CHECK constraints back up the validation: prices non-negative, sold count within edition, ratings 1–5, discount 1–90%, a single settings row.
- Row-level security is enabled on every table with no policies, and the Supabase `anon` and `authenticated` roles are revoked (migration `20261217000100_supabase_rls`). Only the API's database user can read data.

### Money flow

- **Checkout** creates one order per seller. Digital-only orders are delivered immediately.
- **Payouts** are created when an order is delivered (buyer confirms, staff mark it, or 21 days after shipping) and become payable after the payout delay (default 3 days). The platform fee (default 10%, 8% for commissions) is taken from the item price. Discounts are absorbed by the platform.
- **Commissions**: the buyer pays a 50% deposit on accepting the quote. The artist's share of the deposit is scheduled when the first sketch is delivered and the rest when the balance is paid. Cancellation outcomes follow the table in the policy PDF.
- **Disputes** hold related payouts until staff decide.

### Timed jobs (`jobs/`)

Every 5 minutes, one instance at a time (Postgres advisory lock):

- mark shipped orders delivered after 21 days;
- expire commission requests not answered in 3 days;
- cancel commissions whose balance wasn't paid within 14 days of the final preview;
- pay out due payouts.

### Live updates

Panels ask `POST /api/auth/ws-ticket` for a 60-second ticket and connect to the API origin with it. The gateway:

- checks the `Origin` header against `CORS_ORIGINS`;
- puts the socket in `user:<id>`, `role:<ROLE>` and, for staff, `staff`;
- sends only `changed {topic}` (refetch hint) and `notice {text, link}` (toast). Business data never travels over the socket, so it can't leak anything the HTTP API wouldn't show;
- closes the connection when the account's role, access or password changes, and after 60 minutes.

Panels re-fetch through the normal API when told something changed, and refresh everything after reconnecting.

Chat extras (these carry only IDs, flags and timestamps, and go only to the other people in the conversation):

- **Typing:** the browser sends `typing {conversationId, typing}` while the member types (repeated every ~2.5 s, plus a stop). The gateway checks the sender is a participant, allows one signal per 2 s per conversation, and relays it. A socket sending more than 40 events in 10 s is disconnected. Browsers hide the indicator after 6 s without a refresh.
- **Read receipts:** opening a thread (`GET /api/conversations/:id`) moves the reader's `lastReadAt` and sends `read {conversationId, userId, at}`. A background tab asks with `?markRead=false`, so "Seen" only appears once the thread is on screen. Thread responses include each participant's `lastReadAt`.
- **Online status:** the gateway counts each user's open sockets. Going offline waits 8 s, so reloads don't flicker. Changes are sent as `presence {userId, online, lastSeenAt}` only to people who share a conversation, and thread and inbox responses include the same fields.
- Typing state and presence are kept in memory: fine for one API instance. With several, use the socket.io Redis adapter and move presence to Redis.

### Files

- Public images are re-encoded to WebP with metadata stripped (no EXIF or GPS) and stored in Cloudflare R2, served straight from the bucket's public URL (`S3_PUBLIC_URL`).
- R2 folder layout (one folder per kind of image, then `yyyy/mm/<uuid>.<ext>`):
  - public: `artworks/`, `avatars/`, `banners/`
  - private (never linked; streamed by the API after an access check): `private/downloads/`, `private/commissions/references/`, `private/commissions/sketches/`, `private/commissions/previews/`, `private/commissions/finals/`. Set `S3_PRIVATE_BUCKET_NAME` to keep these in a separate, non-public bucket.
- Nothing is written to the API host's disk, so any number of instances can run.
- `GET /api/sitemap` lists public artwork slugs and artist usernames; the website turns it into `/sitemap.xml`.
- Images of works with a digital listing are watermarked. The original is kept in private storage and served by `GET /api/artworks/:id/download` only to buyers and the artist.
- Commission references, sketches and finals are private and served by `GET /api/commissions/:id/assets/:assetId` to the two parties and staff. Finals are released after the balance is paid.
- Uploads are checked by magic bytes, not by file name or MIME type.

## Frontend and admin

Both are Next.js App Router apps using client components with TanStack Query.

- `src/lib/api.ts` sends `X-Requested-With: fetch` on every call, which the API requires for cookie-authenticated writes.
- `src/lib/live.tsx` maps socket topics to query keys and invalidates them, batched every half second.
- Wide tables use `table.stack`. A container query turns rows into cards below 640 px, so pages never scroll sideways on phones. Tabs become a dropdown on phones.
- `scripts/layout-check.mjs` opens every page at 320–1440 px and fails on sideways scroll, client errors or console errors.
