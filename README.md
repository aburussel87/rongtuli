# Tulio

A marketplace and community for independent artists. Members share work, sell originals, prints and digital downloads, and take commissions. Only human-made art is allowed.

The UI screens and policies this project follows are in [docs/Studiolane-UI-screens-and-policies.pdf](docs/Studiolane-UI-screens-and-policies.pdf).

| Folder | What it is | Port |
| --- | --- | --- |
| [backend/](backend) | REST + WebSocket API: NestJS 11, Prisma 6, PostgreSQL | 4000 |
| [worker/](worker) | Cloudflare Worker that serves artwork pictures from the private bucket (live site only) | |
| [frontend/](frontend) | Public website: Next.js 15, React 19, Tailwind 4 | 3000 |
| [admin/](admin) | Staff panel: moderation, disputes, orders, payouts, settings | 3001 |

More detail: [backend/docs/ARCHITECTURE.md](backend/docs/ARCHITECTURE.md), [backend/docs/DEPLOYMENT.md](backend/docs/DEPLOYMENT.md), [backend/docs/SECURITY.md](backend/docs/SECURITY.md).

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
npm run check:layout # every page at 320–1440 px: no sideways scroll, no errors (needs the seed)

cd ../admin && npm run lint:types && npm run build
STAFF_LOGIN=<username> STAFF_PASSWORD=<password> npm run check:layout
```

`smoke`, `test:flows` and `check:layout` create demo orders and commissions, so run them against a development database only.
