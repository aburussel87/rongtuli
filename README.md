# Tulio

A marketplace and community for independent artists. Members share work, sell originals, prints and digital downloads, and take commissions. Only human-made art is allowed.

The UI screens and policies this project follows are in [docs/Studiolane-UI-screens-and-policies.pdf](docs/Studiolane-UI-screens-and-policies.pdf).

| Folder | What it is | Port |
| --- | --- | --- |
| [backend/](backend) | REST + WebSocket API: NestJS 11, Prisma 6, PostgreSQL | 4000 |
| [worker/](worker) | Cloudflare Worker that serves artwork pictures from the private bucket (live site only) | |
| [frontend/](frontend) | Public website: Next.js 15, React 19, Tailwind 4 | 3000 |
| [rongtuli-app/](rongtuli-app) | The same for Android, iPhone and the web: Flutter | |
| [admin/](admin) | Staff panel: moderation, disputes, orders, payouts, settings | 3001 |

More detail: [backend/docs/ARCHITECTURE.md](backend/docs/ARCHITECTURE.md), [backend/docs/DEPLOYMENT.md](backend/docs/DEPLOYMENT.md), [backend/docs/SECURITY.md](backend/docs/SECURITY.md), [crypto/PROTOCOL.md](crypto/PROTOCOL.md) (how originals are locked and change owner).

## How selling works

Tulio holds the buyer's payment until the work has arrived (hard copy) or changed owner (digital). Members read about it under `/learn` on the website and in the app.

- **Hard copies** are posted to the buyer. The artist is paid once the buyer confirms, or after the auto-confirm time.
- **Digital works** have one owner. The original is encrypted on the artist's device before it is uploaded, so neither the server nor staff can open it; everyone else sees a smaller, watermarked copy. After payment the artist hands the ownership over and the buyer gets a new key. If the sale is refunded, the ownership goes back.
- **Keys:** the artwork key is shown once and only its hash is stored. Each member also has one recovery key. If both are lost, nobody can open the file, including Tulio.
- **Pictures:** every artwork has one main picture and up to 4 supporting ones. New pictures on a published work go through the upload check again.
- **What can be sold:** work made by hand is sold as the original only. Digital work can be sold as the digital original and as prints. Prints offered on handmade work before this rule stay until their artist switches them off.
- **Preview:** the upload form can show the artwork's page as visitors will get it, before anything is saved.
- **Addresses** (where an artwork ships from, and where an order goes) are in Bangladesh: division, district or Dhaka North/South, upazila or area, then the lines, with an optional pin on a map. Visitors only see an artist's area; the full address is private. The place list and the map's address live in `backend/src/places`. The map is OpenStreetMap and street search is Photon: both are free, shared services without a key or a guarantee. When Photon doesn't answer, areas are still found from the place list.
- **Loading:** pages show grey shapes of their content (`components/skeleton` on the website and admin panel, `widgets/skeleton` in the app). A new page gets its shapes in `page-skeleton.tsx` and `page_skeleton.dart`.
- **Upload checks** are chosen in the admin panel under Artworks: automatic approval (the default), by an admin, or by AI with an admin as fallback. The AI check needs a detector server: set `AI_DETECTOR_URL` and `AI_DETECTOR_TOKEN` in `backend/.env`.
- **Order numbers** are `T`, the day in Bangladesh (YYMMDD) and that day's serial number: `T2612290001` is the first order of December 29, 2026. The database counts them (`orders.code`).
- **Receipts** are made as PDFs when someone asks for one and are never stored.
- **Problems:** either side can open a case while the payment is held. Both add evidence and staff decide.
- **Dealing outside Tulio:** chat, jobs and commissions warn when a text contains a phone number, email, payment word or outside link. Nothing is blocked. The rules are in `frontend/src/lib/off-platform.ts` and `rongtuli-app/lib/core/off_platform.dart`; change both.

### Jobs and commissions

Each one is for a hard copy or a digital work, and ends with delivery or a transfer of ownership.

| Rule | Value |
| --- | --- |
| Time to work | The buyer's date minus the delivery days (wanted in 4 days, 2 for delivery: 2 days to work) |
| More time | The artist can ask up to 3 times. An unanswered request waits 2 days |
| Time ran out | Marked incomplete; refunded after 3 days unless the buyer gives more time or a case is opened |
| Posted work | Counts as arrived after 21 days if nobody says so earlier |
| Experience points | Finished +100, on time +25, not finished or cancelled by the artist after payment −50. Shown on the artist's profile |

The time rules are in `backend/src/commissions/rules.ts`, the points in `backend/src/experience/experience.service.ts`.

## Run it locally

You need Node.js 20.12 or newer and PostgreSQL 17 on your computer with the [pgvector](https://github.com/pgvector/pgvector) extension. Localhost has its own database; the live site uses Supabase.

```bash
# 1. API
cd backend
cp .env.example .env            # then set JWT_SECRET (openssl rand -hex 32)
createdb rongtuli               # and put its address in DATABASE_URL and DIRECT_URL in .env
npm install
npm run prisma:deploy           # apply migrations
npm run seed                    # optional demo data (safe to re-run)
npm run start:dev

# 2. Website (new terminal)
cd frontend && npm install && npm run dev      # http://localhost:3000

# 3. Admin panel (new terminal)
cd admin && npm install && npm run dev         # http://localhost:3001
```

The app: `cd rongtuli-app && flutter pub get`, then see [rongtuli-app/README.md](rongtuli-app/README.md).

The website and admin panel proxy `/api` to the API, so no CORS setup is needed for the browser. Copy `.env.example` to `.env.local` in `frontend/` and `admin/` only if the API isn't on `localhost:4000`.

### Create the super admin

There is no default admin account, and localhost and the live site each have their own. Create the first super admin from the `backend` folder:

```bash
npm create superadmin <username> <password> --email you@gmail.com --name "Your Name" --phone +8801XXXXXXXXX
```

This is for localhost. For the live site, put `DB=live` in front.

The password needs 12+ characters with three of: lowercase, uppercase, digits, symbols. Sign in at the admin panel with the username. From **Staff** in the panel, super admins add more super admins and staff (username, full name, Gmail, phone). Each new account gets its username and a temporary password by email, and must choose a new password at first sign-in. Super admins tick what each staff member can do; new staff start with a default set.

### Signing in

- **Members (website):** Continue with Google, or enter an email and type the one-time code. The first sign-in creates the account and asks for a name and username. There are no member passwords.
- **Staff (admin panel):** username and password only; members can't sign in to the panel. Staff can also sign in on the website with Google or an email code, like any member: that session has member rights only, and staff powers still need the panel password.
- **For now every email code is `12345`** (`OTP_FIXED_CODE` in the backend env) and no email is sent. Remove that line once Resend is set up (`MAIL_DRIVER=resend`), and real codes are emailed.
- Google sign-in needs a Google OAuth client: see *Google sign-in* in [backend/docs/DEPLOYMENT.md](backend/docs/DEPLOYMENT.md).

### Demo accounts (after `npm run seed`)

Sign in on the website with the email below and code `12345`.

| Email | Role in the demo |
| --- | --- |
| `mira@example.com` | Artist with sales, orders to ship and a commission in sketch review |
| `jin@`, `tomas@`, `lena@`, `ana@example.com` | Artists |
| `dev@example.com` | Artist who has also requested a commission |
| `sam@example.com` | Buyer with orders and a commission |

Discount code `WELCOME10` gives 10% off.

## Things to know

- **Payments are in test mode.** Checkout never asks for card details; orders are placed as if payment succeeded. Connect a real provider in `backend/src/payments/payments.service.ts` before launch.
- **Images live in Cloudflare R2**, never on local disk: public `avatars/`, `banners/`; private `private/artworks/`, `private/masters/`, `private/downloads/` and `private/commissions/{references,sketches,previews,finals}/`. Set the `S3_*` keys in `backend/.env` (see `.env.example`).
- **Moving older local files to R2:** `cd backend && npm run storage:move-to-r2` shows what would move; add `-- --apply` to upload them and rewrite the image links in the database.
- **Search and link previews:** the website serves `/sitemap.xml` (submit it in Google Search Console), `/robots.txt`, a web manifest, tab icons and Open Graph images; artist pages use their own image and text in link previews; artwork pages use the artwork itself only when its artist allows free downloads.
- **Emails are printed to the API log** by default. Set `MAIL_DRIVER=resend` and `RESEND_API_KEY` to send them. Until then, a new staff member's temporary password is shown once on the Staff page (never logged) so you can pass it on.
- **The fixed `12345` code is for testing only.** While `OTP_FIXED_CODE` is set, anyone who knows a member's email can sign in as them. Staff accounts are never affected.
- **Ownership and copyright texts need a lawyer's check** before launch.
- **Old app versions keep working,** but members must update the app to upload or buy digital works.
- **Policies are drafts.** Items highlighted on the `/legal/*` pages (company name, jurisdiction, contact emails) must be filled in before launch.
- **One session per browser on localhost.** Cookies ignore ports, so signing in to the admin panel at `:3001` replaces the website session at `:3000`. In production the two run on different hostnames.

## Checks

```bash
cd backend
npm run lint:types && npm run build
npm run smoke        # HTTP checks against a running API (auth, validation, uploads, permissions)
npm run test:flows   # buy → ship → receive → payout → review; full commission lifecycle
npm run test:ws      # live-update socket: tickets, origins, rooms

cd ../frontend && npm run lint:types && npm run build
npm test             # encryption and ownership; the ones that need a test API are skipped
npm run check:layout # every page at 320–1440 px: no sideways scroll, no errors (needs the seed)

cd ../rongtuli-app && flutter analyze && flutter test

cd ../admin && npm run lint:types && npm run build
STAFF_LOGIN=<username> STAFF_PASSWORD=<password> npm run check:layout
```

`smoke`, `test:flows` and `check:layout` create demo orders and commissions, so run them against a development database only.
