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
| `auth`, `sessions` | Member sign-in (Google, email code), staff sign-in and password change, signed-in devices, 18+ confirmation, WebSocket tickets, the global JWT and permission guards |
| `users`, `profiles` | Accounts, public profiles, follows, avatars and banners, commission packages |
| `artworks` | Upload, edit, publish, listings (original, print sizes, digital), feed, explore, likes, saves, comments, paid downloads |
| `search` | Typo-tolerant search and search by meaning for artworks and people |
| `shop` | Cart, checkout (one order per seller), orders, shipping, delivery, reviews |
| `commissions` | Request → quote → payment in full, held → sketch review → final files → both confirm; cancellations |
| `conversations` | Direct and commission messages |
| `payments` | Payment provider boundary. Currently a test provider that never handles card data |
| `payouts` | What sellers are owed, created once both sides confirmed: `PENDING` → `PAID`, `HELD` during cases, `CANCELLED` on refund |
| `disputes` | Tulio Protect cases on orders and commissions: evidence from both sides, then staff refund, split or release |
| `pricing` | Every price, fee and deadline (one row, edited at `/prices` in the panel), fee sums and income figures. Global: read prices only through it |
| `plans` | The artist monthly plan: free, active, grace, basic (`plan-state.ts`), and the free plan of 5 artworks (`free-plan.service.ts`) |
| `credits` | Credit packs and balances for job applications |
| `job-board` | Jobs posted by members, applications, choosing an artist (which starts a commission), moderation |
| `promotions` | Paid placements for artworks, profiles, jobs and outside ads; `placements.service.ts` picks what a page shows |
| `reports` | Member reports and moderation actions (warning, removal, suspension, ban, restore) |
| `admin`, `admin-users` | Staff endpoints; staff accounts and permissions (super admins only) |
| `audit` | Records every staff change in `activity_logs` |
| `settings` | The site announcement (single row) |
| `storage` | Image checks and re-encoding, watermarks, Cloudflare R2 upload/stream/delete |
| `realtime` | socket.io gateway; tells panels what changed |
| `notifications`, `mail` | In-app notifications; email (log or Resend) |
| `jobs` | Timed work every 5 minutes under a Postgres advisory lock (not the jobs board, that is `job-board`) |

### Request pipeline

Every request passes, in order:

1. `helmet`, cookie parsing, JSON body limit 1 MB. Signed-in requests and writes get `Cache-Control: no-store`; anonymous reads may be cached and revalidated.
2. `ClientIpThrottlerGuard`: 120 requests per minute per IP, with tighter limits on sign-in codes (5 per minute), staff login (5 per minute), checkout, uploads, comments, messages and reports.
3. `JwtAuthGuard`: reads the session cookie (`rt_session`, or `rt_session_staff` from the admin panel) or a Bearer token, reloads the session and its user from the database, and rejects signed-out devices, closed or suspended accounts and tokens issued before a password or role change. Staff on a temporary password can only call `@AllowPendingPassword()` routes. Routes marked `@Public()` allow anonymous access but still recognise a signed-in user.
4. `RolesGuard`: `@Staff()`, `@SuperAdmin()` and `@RequirePermission(...)` checks. Roles are `USER`, `STAFF` and `SUPER_ADMIN`; staff hold a list of permissions and `SUPER_ADMIN` passes every check.
5. `ValidationPipe` with whitelisting: unknown fields are rejected.
6. `AuditInterceptor`: for handlers marked `@Audit(...)`, writes an activity log row and tells staff panels to refresh.
7. `PrismaExceptionFilter`: unique violations become 409, missing rows 404, and anything unexpected a generic 500 with no internals.

### Data model

`prisma/schema.prisma` is the source of truth. Points worth knowing:

- Money is Bangladeshi taka, stored as integer paisa (100 = ৳1). Columns and fields are still called `…_cents`. Show it with `money()` and read input with `toPaisa()` (`lib/money.ts`, shared with admin), or `formatMoney()` in the API. Orders and order items snapshot titles and prices at purchase.
- The home feed (`artworks/feed.service.ts`, scoring in `feed-ranking.ts`) is ranked per member: relationship with the artist, taste, popularity, likes by people they follow and freshness; artworks already seen or liked move down, artists are spread out, and suggestions are mixed in. The order is kept in memory for one visit (`load`). Visitors share one order for a minute.
- `Artwork.priceFromCents` is denormalised from active listings so feeds can sort and filter by price.
- `Listing.soldCount` is incremented atomically with a condition on the edition size, so editions can't oversell.
- Database CHECK constraints back up the validation: prices non-negative, sold count within edition, ratings 1–5, discount 1–90%, a single settings row.
- Row-level security is enabled on every table with no policies, and the Supabase `anon` and `authenticated` roles are revoked (migration `20261217000100_supabase_rls`). Only the API's database user can read data.

### Signed-in devices

- Each sign-in creates a `sessions` row, and the cookie's token carries its id. Deleting the row signs that device out at once: requests are refused, its live connection closes and its push notifications stop.
- A sign-in lasts `JWT_EXPIRES_IN` (7 days), or `TRUSTED_DEVICE_EXPIRES_IN` (30 days) with "Trust this device" ticked. The device asking can switch this later (`PATCH /api/auth/sessions/current`).
- Members see their devices in Settings, staff at `/profile` in the panel.
- **Members and staff are separate accounts.** The same email or username can exist once in each (`@@unique([email, role])`), with its own profile, devices and history. Google and email codes only ever open the member account; username and password only the staff account. Staff accounts never appear on the website.
- They also use separate cookies, `rt_session` and `rt_session_staff`, so on localhost one browser can be signed in to both. `appOf()` in `auth/auth-cookie.ts` tells which app a request came through.
- Signing in again in the same browser replaces its row. An account keeps at most 20; expired rows are removed by the timed jobs.

### Search

- The rules are SQL functions in migration `20261225000000_sessions_and_search`: `search_artworks` and `search_people`. Every word must match the title, medium, category, tags, artist or description. Spelling mistakes and missing accents are allowed, except in the description.
- With `CLOUDFLARE_AI_TOKEN` set, works close in meaning to the search follow the text matches ("sea at night" finds a harbour painting), in English, Bangla and other languages. Vectors come from the `bge-m3` model on Cloudflare Workers AI and are stored with pgvector in `artwork_embeddings`.
- The timed jobs add vectors for new and edited artworks, so search by meaning can be up to 5 minutes behind. Text search is immediate.
- If Cloudflare is slow (over 2 s), down, or the daily free limit is used up, searches go on with text only.
- The matching thresholds are constants in `search.service.ts`. They were tuned on the 12 demo artworks, so revisit them once there is a real catalogue.

### Prices and fees

The rules come from the monetization and transaction policy PDF. Everything starts at 0, so the site is free until staff with the "pricing" permission change it at `/prices`.

- `GET /api/pricing` is public and holds every price, fee and deadline. Members see it at `/pricing` and their own plan at `/studio/plan`. The website reads it with `usePricing`; never write a price or a number of days into a page.
- Money is integer paisa, fees are basis points (250 = 2.5%). `feesFor()` in `pricing/fees.ts` is the only place that works out a fee. The Tulio Protect fee is a share of the price of the work, the payment fee a share of the money that moves; each is paid by the buyer or the seller, as set in the panel. Orders and commissions store the fees they were charged, so a price change never touches old ones.
- **Free period:** staff set a start and an end at `/prices`. Between them every charge is 0. `PricingService.get()` gives what counts now, so charge with it; `regular()` gives the usual prices. `GET /api/pricing` returns both, and `<PriceTag>` (`components/price-tag.tsx`) crosses out the higher price in red. Always show a Tulio price with it. Times are typed and shown in Bangladesh time (`lib/bd-time.ts`).
- **Live prices:** saving prices or a credit pack sends the public prices to every open tab in one `prices` websocket event (`RealtimeService.pricesChanged`), which fills the `['pricing']` query. Signed-out visitors have no socket: they get the prices when a page loads or its tab is opened again. About, Help and the legal pages are rendered on the server and follow within a minute.
- **Free one by one, and compare prices:** each charge has its own Free switch (`pricing.free_charges`; the price is kept) and a higher price to cross out (`pricing.compare_prices`), and so does each credit pack. `pricing/charges.ts` works with both: `regular()` already has the switched-off charges at 0, and `crossedOut()` gives what to show crossed out. A compare price never changes what is charged. On the website `costOf(pricing, key)` gives both numbers for `<PriceTag>`. A new charge goes in `NO_CHARGES`, `ChargesDto`, `FreeChargesDto` and the panel's `fields.ts`.
- **Artist plan:** nobody pays while the monthly price is 0 or free. Without a paid plan an artist is on the free plan (`BASIC`): 5 artworks (`FREE_ARTWORKS`), shown and for sale, and no new commissions or job applications. When a paid (or free) time ends with more than 5, the newest 5 stay and the rest get `artworks.hidden_by_plan` until the artist chooses their 5 (`POST /api/plan/keep`), once until they pay again (`artist_plans.kept_at`). Staff can allow extra days first with `graceDays`, normally 0. Hidden works are gone for everyone but the artist (`PUBLIC_ARTWORK` in `artworks/visible.ts`); open orders carry on, and paying brings everything back at once. Uploads are checked by `PlansService.assertRoom` inside the creating transaction. Months are paid by hand; nothing is charged automatically.
- **What visitors may see** is decided by `PUBLIC_ARTWORK` / `isPublicArtwork` in `artworks/visible.ts`. Use it for every public list of artworks (search results go through it too).
- **Promotions** are always marked "Promoted" and never change the order of normal results. A page shows at most one per person, and everyone has the same chance however many they run. In a search or category only fitting ones appear. Outside ads wait for staff (`promotions` permission); when they refuse one or take it down they choose whether to refund the unused days.

### Money flow

- **Payments** go through the TEST provider in `payments/`: no real money moves. A real one (bKash or a marketplace product) replaces the methods there.
- **Checkout** creates one order per seller. Tulio holds the payment. Digital-only orders are delivered immediately.
- **Commissions** are paid in full when the buyer accepts the quote, and held. The buyer sees a watermarked preview of the final work; the files themselves open once they confirm.
- **Confirmation:** the buyer confirms, or stays silent for `autoConfirmDays` (7) after delivery, which counts as confirmed. Only then is the seller's payment released.
- **Cases:** opening one holds the payment and stops work. Both sides add evidence for `evidenceDays` (3), staff decide within `decisionDays` (7): full refund with fees, a split, or release.
- Every status change is conditional on the status that was read (`updateMany` with the old status), so two people acting at once can't overwrite each other: one gets a 409. Do the same for new steps.
- Contact details and payment requests in chat get a warning about paying outside Tulio; members can report them (`OFF_PLATFORM`).

### Timed jobs (`jobs/`)

Every 5 minutes, one instance at a time (Postgres advisory lock):

- mark shipped orders delivered after 21 days;
- expire commission requests not answered in 3 days;
- confirm delivered orders and commissions whose buyer stayed silent;
- update artist plans (moving to and from the free plan, reminders);
- pay out due payouts;
- remove expired sign-ins and update search vectors.

### Live updates

Panels ask `POST /api/auth/ws-ticket` for a 60-second ticket and connect to the API origin with it. The gateway:

- checks the `Origin` header against `CORS_ORIGINS`;
- puts the socket in `user:<id>`, `role:<ROLE>` and, for staff, `staff`;
- sends only `changed {topic}` (refetch hint) and `notice {text, link}` (toast). Business data never travels over the socket, so it can't leak anything the HTTP API wouldn't show;
- closes the connection when the account's role, access or password changes, and after 60 minutes.

Panels re-fetch through the normal API when told something changed, and refresh everything after reconnecting.

Chat extras (these carry only IDs, flags and timestamps, and go only to the other people in the conversation):

- **Likes** (`artworks/like-notices.service.ts`): one bell entry per artwork ("Rafi and 4 others liked …") plus at most one pop-up a minute, never a push. Liking again within a day doesn't notify again.
- **Comments:** an open artwork page sends `watch-artwork` and joins that artwork's room. The room gets `comment`, `comment-removed` and `comment-typing`. Signed-in visitors only.
- **Messages** arrive whole (`message`). The browser gives each one a `clientId`: it shows its own copy at once, and sending the same id again returns the stored message instead of a second one.
- **Chat extras** (`conversations/message-view.ts`, `message-files.service.ts`, `chat-library.service.ts`): `reaction`, `message-updated` and `message-deleted` events. A sender can edit the text for 15 minutes, unless the message was reported. `GET /api/conversations/:id/library?kind=media|files|links` lists what was shared. Deleting erases the text, files and reactions; if a report is open, that waits until staff close it.
- **Typing:** the browser sends `typing {conversationId, typing}` while the member types (repeated every ~2.5 s, plus a stop). The gateway checks the sender is a participant, allows one signal per 2 s per conversation, and relays it. A socket sending more than 40 events in 10 s is disconnected. Browsers hide the indicator after 6 s without a refresh.
- **Read receipts:** opening a thread (`GET /api/conversations/:id`) moves the reader's `lastReadAt` and sends `read {conversationId, userId, at}`. A background tab asks with `?markRead=false`, so "Seen" only appears once the thread is on screen. Thread responses include each participant's `lastReadAt`.
- **Delivered ticks:** a tab sends `delivered {conversationId}` when a message arrives, and `delivered {}` after connecting. That moves `lastDeliveredAt` and sends `delivered {conversationId, userId, at}` to the others. Ticks: ✓ sent, ✓✓ delivered, coloured ✓✓ seen.
- **Active status:** a tab reports `presence {active, since}`: on screen and used in the last 5 minutes, or not (`lib/activity.ts`). Someone is online while any of their tabs is active. Going away waits 8 s, so reloads don't flicker. Changes are sent as `presence {userId, online, lastSeenAt}` only to people who share a conversation, and thread and inbox responses include the same fields.
- Typing state and presence are kept in memory: fine for one API instance. With several, use the socket.io Redis adapter and move presence to Redis.

### Files

- Public images are re-encoded to WebP with metadata stripped (no EXIF or GPS) and stored in Cloudflare R2, served straight from the bucket's public URL (`S3_PUBLIC_URL`).
- R2 folder layout (one folder per kind of image, then `yyyy/mm/<uuid>.<ext>`):
  - public: `avatars/`, `banners/`
  - private (never linked; streamed by the API after an access check): `private/artworks/` (pictures as shown), `private/masters/`, `private/downloads/`, `private/messages/`, `private/commissions/references/`, `private/commissions/sketches/`, `private/commissions/previews/`, `private/commissions/finals/`. Set `S3_PRIVATE_BUCKET_NAME` to keep these in a separate, non-public bucket.
- Nothing is written to the API host's disk, so any number of instances can run.
- `GET /api/sitemap` lists public artwork slugs and artist usernames; the website turns it into `/sitemap.xml`.
- The artist's original photo is never kept: the browser sends a copy of at most 2000 px (`upload/shrink-picture.ts`), the API enforces the same limit, and that copy is kept under `private/masters/` (hidden photo data removed). The upload page promises this, so never send or store more. `displayAsIs` ("Already compressed") shows the picture as the artist prepared it. The file of a paid download is asked for separately and is the only one stored in full (`private/downloads/`). Visitors get a copy in the artist's `displaySize` (600–2000 px), `displayQuality` and `watermark` (with its strength and corner), all worked out in `artworks/display.ts`; the upload form tries settings with `POST /api/artworks/picture-preview`, which stores nothing; `ArtworkPicturesService.refresh` makes the copies again when a setting changes. `artwork_images.rendition` says how the current copy was made. Pictures from before this have no master until their first change: then the copy on the site becomes it, so they can't get larger than that, and ones with a watermark baked in stay as they are.
- Pictures have no file link. Their address is `/api/pictures/:imageId/:version` (`picture-url.ts`), which only the site's own pages can call and which answers with sealed bytes (`seal.util.ts`). With `PICTURES_URL` set, the API's answers carry a signed address on the Cloudflare Worker (`worker/`) instead, which does the same from the bucket directly; `components/picture/` unseals them and draws a canvas. Always show artwork pictures with `<Picture>`, never `<img>`. This stops links, new tabs, "Save image" and copying from the inspector; it can't stop screenshots or someone who writes code against the page.
- `freeDownload` turns that off for one artwork: the address ends in `.webp` and is a normal image, visitors can save a JPEG (`GET /api/artworks/:id/images/:imageId/download`), and link previews show the artwork instead of the site's picture.
- With an active digital listing the public copies are at most 1200 px with a repeated watermark and there is no free download. The full file is served by `GET /api/artworks/:id/download` only to buyers and the artist.
- Commission references, sketches and finals are private and served by `GET /api/commissions/:id/assets/:assetId` to the two parties and staff. Finals open for the buyer once they confirm.
- Uploads are checked by magic bytes, not by file name or MIME type.

## Frontend and admin

Both are Next.js App Router apps using client components with TanStack Query.

The website (`frontend/src`) is organised by feature:

| Folder | What goes there |
| --- | --- |
| `app/` | Routes only: read the URL params, wrap in `RequireLogin` or `Suspense`, render one view from `features/`. Static pages (about, help, legal) keep their content here. |
| `features/<domain>/` | Everything for one domain (`artworks`, `orders`, `commissions`, `messages`, `upload`…): the view, its parts, and hooks such as `use-order.ts` that hold its data and actions. |
| `components/ui/` | Generic building blocks, one per file, imported from `@/components/ui`. They know nothing about the domain. |
| `components/loader/` | Every loading state. `picture.tsx` is the animated picture (the home page's ribbon of paint, from `components/motion/ribbon.ts`, going round an infinity sign), `spinner.tsx` the small one for buttons; `index.tsx` has the ready-made uses (`PageLoader`, `SectionLoader`, `Loader`, `Busy`). `loading.tsx` files show it while a page opens. See it at `/dev/loader` (development only). |
| `components/picture/` | The artwork picture (see Files). |
| `components/layout/` | Header, navigation, account menu and the announcement bar. `side-panel.tsx` is the fixed left panel from 1024 px, `drawer.tsx` the fold-out one below that; both show the links in `nav-links.ts`. Settings, profile and log out are only in the account menu, top right. |
| `components/layout/site-main.tsx` | The box every page sits in, as tall as the sidebar (`--panel-h`) and tinted by its section (`nav-links.ts`). Pages start with `PageHeader`. The feed and Messages bring their own boxes. |
| `components/motion/` | Movement every page shares: the gliding highlight (`use-sliding-mark.ts`), artwork tilting toward the mouse, and the paint that follows it. Their CSS is `app/motion.css`, colours and type are in `app/globals.css`, and the light, dark and custom looks people pick in Settings are in `lib/theme.ts`. A new surface uses `bg-surface`/`bg-page`, never `bg-white`, so it works in the dark. |
| `lib/` | API client, session, live updates, formatting, shared types and small helpers. Never imports from `features/`. |

**The admin panel uses the same design.** `admin/scripts/sync-shared.ts` copies the files in its `SHARED` list (colours, fonts, `ui`, loader, motion, picture, page frame, looks) from `frontend/src` to the same path in `admin/src` on every `dev` and `build`. Edit them only in `frontend/`; the copies are committed. What belongs to the panel alone: `components/layout/nav-links.ts` (its links and the permission each needs), `components/admin/` (list, filter and pager parts) and `features/` (prices, plans, promotions, jobs, disputes, dashboard).

A view that needs many actions keeps them in one hook and passes the result to its parts (see `features/orders/order-view.tsx`).

Shared by both apps, or specific to one where noted:

- `src/lib/api.ts` sends `X-Requested-With: fetch` on every call, which the API requires for cookie-authenticated writes.
- `src/lib/live.tsx` maps socket topics to query keys and invalidates them, batched every half second. Chat events change the cached chat and inbox directly (`lib/chat-cache.ts`).
- `features/messages/` is the chat: `thread-view.tsx` is one conversation (in Messages and on commission pages), `conversations.tsx` the list around it. Text uses `font-chat`: the site's font, with Tiro Bangla for Bangla letters.
- Wide tables use `table.stack`. A container query turns rows into cards below 640 px, so pages never scroll sideways on phones. Tabs stay in one line at every width: names on laptops, icons on phones with the name beside the open one.
- `backend/scripts/flows.mjs` and `backend/scripts/monetization.mjs` run the order, commission, plan, credit, job and promotion rules against a running API. The second changes prices: only on a throwaway, freshly seeded database.
- `scripts/layout-check.mjs` opens every page at 320–1440 px and fails on sideways scroll, client errors or console errors.
