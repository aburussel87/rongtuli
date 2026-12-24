# Deployment

A typical setup is the API on Render (or any Node host), the website and admin panel on Vercel, the database on Supabase Postgres and images in Cloudflare R2. Ready-to-paste env files: `backend/.env.render`, `frontend/.env.vercel`, `admin/.env.vercel` (all git-ignored; replace the values marked CHANGE ME). Any equivalent hosts work.

## 1. Database (Supabase)

1. Create a project. From **Connect**, copy two connection strings:
   - **Transaction pooler** (port 6543) → `DATABASE_URL`. The API adds `pgbouncer=true&connection_limit=5` automatically for port 6543.
   - **Session pooler or direct** (port 5432) → `DIRECT_URL`, used only by migrations.
2. Migrations run automatically on every Render deploy (see step 3). To check or apply them by hand from your machine, with the production URLs in `backend/.env.supabase`:

   ```bash
   cd backend
   npm run prisma:status:live    # read-only: shows pending migrations
   npm run prisma:deploy:live    # applies them
   ```

   The second migration turns on row-level security for every table and revokes Supabase's `anon` and `authenticated` roles, so the public Supabase API keys can't read app data.
3. Don't run `npm run seed` in production: it creates demo members anyone could sign in as.
4. Create the first super admin once, with the live URLs in `backend/.env.supabase`: `DB=live npm create superadmin <username> <password> --email you@gmail.com --name "Your Name" --phone +8801XXXXXXXXX`. Add everyone else from the panel's **Staff** page.

## 2. Images (Cloudflare R2)

1. In Cloudflare → **R2**, create a bucket (for example `tulio`). Under **Settings → Public access**, connect a custom domain (recommended) or enable the `r2.dev` URL. That URL is `S3_PUBLIC_URL`.
2. Under **R2 → Manage API tokens**, create a token with *Object Read & Write* on the bucket. Copy the access key ID, the secret, and the S3 endpoint `https://<account-id>.r2.cloudflarestorage.com`.
3. Create a second bucket **without** public access (no custom domain, r2.dev off), give the same API token *Object Read & Write* on it, and set `S3_PRIVATE_BUCKET_NAME`. Artwork pictures, full photos, paid originals, chat and commission files go there. When the variable is added to a site that already has files, run `npm run storage:make-private:live` (dry run), then `npm run storage:make-private:live -- --apply`, and purge the Cloudflare cache of the public domain.

The API writes one folder per kind of image, then `yyyy/mm/<uuid>.<ext>`:

| Folder | What | Served |
| --- | --- | --- |
| `avatars/`, `banners/` | Profile pictures and banners | Public URL |
| `private/artworks/` | Artwork pictures as shown on the site | Through the API; as normal images only when the artist allows downloads |
| `private/masters/` | Full photos of every artwork, as uploaded | Never sent out; the public copies are made from them |
| `private/downloads/` | Full-size originals of digital listings | Streamed by the API to buyers only |
| `private/messages/` | Photos and files sent in chats | Streamed by the API to people in that chat |
| `private/commissions/references/`, `sketches/`, `previews/`, `finals/` | Commission files | Streamed by the API to the client, artist and staff |

Nothing is written to the API host's disk. To move files from an older local install: `npm run storage:move-to-r2` (dry run), then `npm run storage:move-to-r2 -- --apply`.

## 3. API (Render or similar)

- Root Directory: `backend`.
- Build: `npm ci --include=dev && npm run build` (runs `prisma generate` on install). `--include=dev` is needed because `NODE_ENV=production` would otherwise skip the Nest and Prisma command-line tools.
- **Pre-Deploy Command: `npx prisma migrate deploy`.** It applies any new migrations after the build and before the new version goes live. If a migration fails, the deploy stops and the previous version keeps serving. It uses `DIRECT_URL` from the service's Environment, so set that too.
  - **Free plan** (no Pre-Deploy Command): put it in the build instead: `npm ci --include=dev && npx prisma migrate deploy && npm run build`.
  - Use `npx prisma migrate deploy` here, not `npm run prisma:deploy`: that script loads local `.env` files, which don't exist on Render.
  - `migrate deploy` only applies migrations already in `prisma/migrations`. It never resets data or creates new migrations, and does nothing when the database is up to date.
  - Migrations run before the new code starts, so keep them compatible with the version still running: add columns first, remove old ones in a later deploy.
- Start: `npm run start:prod`.
- Health check: `GET /api/health`.
- Node 20.12 or newer (`NODE_VERSION=22` is set in `.env.render`).
- In Render → the service → **Environment**, use *Add from .env* and paste `backend/.env.render`.

Environment (see `.env.example` for every key):

| Key | Production value |
| --- | --- |
| `NODE_ENV` | `production` (also turns off Swagger at `/docs`) |
| `DATABASE_URL`, `DIRECT_URL` | From step 1 |
| `JWT_SECRET` | 32+ random characters: `openssl rand -hex 32`. Changing it signs everyone out |
| `TRUST_PROXY` | `true` when behind exactly one proxy (Render, Cloudflare). Needed for correct client IPs in rate limits and logs |
| `CORS_ORIGINS` | Exact origins of the website and admin panel, comma separated, e.g. `https://tulio.bd,https://admin.tulio.bd` |
| `PUBLIC_SITE_URL` | Website URL. Google sign-in returns here, so it must match the redirect URI registered with Google |
| `ADMIN_PANEL_URL` | Admin panel URL, used in the email new staff receive |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in for members (see below). Empty = no Google button |
| `OTP_FIXED_CODE` | **Testing only**: every email code is this value and no email is sent. Delete it once Resend works |
| `PUBLIC_API_URL` | This API's public URL |
| `COOKIE_DOMAIN` | Leave empty. Each panel proxies `/api`, so cookies stay on the panel's own host |
| `PICTURES_URL`, `PICTURES_SIGNING_KEY` (optional) | Address and secret of the picture Worker, see `worker/README.md`. Set them only after the files were moved to the private bucket |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_ENDPOINT`, `S3_BUCKET_NAME`, `S3_PUBLIC_URL` (+ optional `S3_PRIVATE_BUCKET_NAME`) | From step 2 |
| `MAIL_DRIVER=resend`, `RESEND_API_KEY`, `MAIL_FROM` | Sign-in codes, staff welcome and password-reset emails |
| `MAIL_REPLY_TO` | Where replies to our emails go: `support@tulio.bd` |

Run one instance, or several: timed jobs take a Postgres advisory lock so only one instance runs them. With several instances, socket.io needs sticky sessions or a Redis adapter for live updates to reach every panel. Without either, panels fall back to polling every 60 seconds.

## 4. Website and admin panel (Vercel or similar)

Deploy `frontend/` and `admin/` as two separate projects, with the root directory set to each folder.

| Key | Value |
| --- | --- |
| `API_ORIGIN` | The API URL. Used server-side by the `/api` rewrite, and for link previews and the sitemap |
| `NEXT_PUBLIC_API_ORIGIN` | The API URL. Used by the browser for the live-update socket |
| `NEXT_PUBLIC_SITE_URL` | The website's public URL. Website: absolute URLs in link previews, `sitemap.xml` and `robots.txt`. Admin: "open on site" links |
| `GOOGLE_SITE_VERIFICATION` | Website only, optional: the token from Search Console's *HTML tag* method |

Paste `frontend/.env.vercel` or `admin/.env.vercel` into Vercel → Settings → Environment Variables (it accepts a pasted `.env`).

Put the admin panel on its own hostname (for example `admin.yourdomain`). It sends `X-Robots-Tag: noindex`. You can also restrict it by IP or SSO at the edge.

## 5. Google Search Console

1. Add a *URL prefix* property for the website URL. Verify with the *HTML tag* method: set `GOOGLE_SITE_VERIFICATION` to the `content` value and redeploy (or use DNS if you own the domain).
2. **Sitemaps** → submit `sitemap.xml`. It lists the home, explore, about, help and policy pages, every public artist (`/@username`) and every published, non-mature artwork. It refreshes hourly.
3. `robots.txt` keeps account pages (`/studio`, `/orders`, `/messages`, …) out of search. The admin panel disallows everything.

Link previews: every page has an Open Graph and Twitter card (1200×630 brand image). Artwork pages use the artwork image and artist pages use the banner or avatar. Check with a link-preview debugger after deploy.

## 6. Google sign-in (Google Cloud Console)

Members can sign in with Google. The API does the OAuth flow; the browser only sees Google and your website. You need one OAuth client.

**A. Create a project**

1. Open <https://console.cloud.google.com> and sign in with the Google account that should own the app.
2. Click the project picker at the top → **New project**. Name it `Tulio` → **Create**, then select it.

**B. Set up the consent screen** (what people see when they click *Continue with Google*)

3. Menu → **APIs & Services** → **OAuth consent screen** (it opens *Google Auth Platform*) → **Get started**.
4. *App information*: App name `Tulio`, User support email: your Gmail. **Next**.
5. *Audience*: **External**. **Next**.
6. *Contact information*: your email. **Next** → tick the policy agreement → **Create**.
7. **Branding** (left menu):
   - App home page: your website URL, e.g. `https://tulio.bd`
   - Privacy policy: `https://tulio.bd/legal/privacy`
   - Terms of service: `https://tulio.bd/legal/terms`
   - Authorized domains: `tulio.bd`.
   - Skip the logo for now: uploading one sends the app to Google's brand review, which can take days.
   - **Save**.
8. **Data access** → **Add or remove scopes** → tick `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile` → **Update** → **Save**. These are basic scopes, so no Google review is needed.
9. **Audience** → under *Publishing status* click **Publish app** → **Confirm**. While it says *Testing*, only the test users you list there can sign in.

**C. Create the OAuth client**

10. **Clients** → **Create client**.
11. Application type: **Web application**. Name: `Tulio website`.
12. *Authorized JavaScript origins* → **Add URI** for each:
    - `http://localhost:3000`
    - `https://tulio.bd` (your real website URL)
13. *Authorized redirect URIs* → **Add URI** for each (this is the important one):
    - `http://localhost:3000/api/auth/google/callback`
    - `https://tulio.bd/api/auth/google/callback`
14. **Create**. Copy the **Client ID** and the **Client secret** right away (download the JSON too). Newer consoles show the secret only once.

**D. Give the keys to the API**

15. Local: in `backend/.env` set `GOOGLE_CLIENT_ID=` and `GOOGLE_CLIENT_SECRET=` to the copied values. Render: add the same two keys under the service's **Environment**.
16. Check `PUBLIC_SITE_URL` is exactly the website origin you registered (`http://localhost:3000` locally, `https://tulio.bd` on Render), with no trailing slash. The callback address is built from it.
17. Restart the API. The website's sign-in page now shows **Continue with Google**.

**Fixing problems**

| Google says | Fix |
| --- | --- |
| `Error 400: redirect_uri_mismatch` | The redirect URI in step 13 must match `PUBLIC_SITE_URL` + `/api/auth/google/callback` exactly: same `http`/`https`, same domain, no trailing slash. Changes can take a few minutes to apply |
| `Access blocked: … has not completed the Google verification process` / only some people can sign in | The app is still in *Testing*: publish it (step 9) or add those people as test users |
| `invalid_client` | Wrong or mixed-up client ID/secret, or the secret was regenerated: copy both again |
| Sign-in page shows "This is a staff account…" | That email belongs to a staff account. Staff sign in at the admin panel with their username and password |

When you move to your own domain, add its origin and callback URI to the same client (steps 12–13), add the domain under Branding, and update `PUBLIC_SITE_URL`.

## Search by meaning (Cloudflare Workers AI, optional)

Typo-tolerant search needs no setup. Search by meaning is free up to Cloudflare's daily limit (10,000 neurons, roughly 9 million tokens of text):

1. [dash.cloudflare.com](https://dash.cloudflare.com) → the account that holds the R2 bucket → **Workers AI** → **Use REST API** → **Create a Workers AI API Token**.
2. **Render → API → Environment**: `CLOUDFLARE_AI_TOKEN` = that token. The API logs `Search by meaning on (Cloudflare Workers AI)` at start.
3. Existing artworks are added within a few minutes: `Search vectors updated for … artwork(s)`.

## 7. Push notifications (Firebase Cloud Messaging)

Members can get phone and browser notifications for messages, orders and commissions, and comments, reviews and followers, each with a switch in **Settings → Notifications**. Moderation notices are never pushed. Until this is set up, the Notifications section is hidden and nothing is sent.

1. [console.firebase.google.com](https://console.firebase.google.com) → **Create a project** (`Tulio`; Analytics not needed).
2. Project home → **Web** (`</>`) → nickname `Tulio website` → **Register app** (no Firebase Hosting). Copy the `firebaseConfig` values.
3. ⚙️ **Project settings → Cloud Messaging**: check *Firebase Cloud Messaging API (V1)* is enabled. Under **Web Push certificates** → **Generate key pair** and copy the key.
4. ⚙️ **Project settings → Service accounts → Generate new private key**. Keep the downloaded JSON secret.
5. **Vercel → website project → Environment Variables** (then redeploy, since these are built in):

   | Variable | From |
   | --- | --- |
   | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | `firebaseConfig` (step 2) |
   | `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Web Push key (step 3) |

   Add the same seven variables to the **admin panel** project too, for staff alerts.
6. **Render → API → Environment**: `FIREBASE_SERVICE_ACCOUNT` = the whole JSON file from step 4 (paste it as is, or base64 of it). The API logs `Push notifications on (Firebase project …)` at start.

How it behaves:

- A push goes to every device the member turned on. On a device where a Tulio tab is visible, the push stays quiet: the page already shows a pop-up.
- Several messages from one chat replace each other as one notification: "Name (3 new messages)". The count restarts once they open the chat.
- Signing out stops pushes to that browser. Dead devices are removed automatically; each member keeps at most 10.
- iPhone and iPad: only after adding Tulio to the Home Screen (iOS 16.4+); Safari tabs can't receive pushes there.
- Staff: super admins and staff with the Reports or Disputes permission can turn on alerts for new reports and new cases in the admin sidebar ("Notify me of new reports & cases"). Bursts become one alert ("4 new reports"). They open the admin panel (`ADMIN_PANEL_URL`).
- If the Firebase browser API key is restricted to websites (Google Cloud → Credentials), list both `https://tulio.bd/*` and `https://admin.tulio.bd/*`.

## 8. Before launch

- Connect a real payment provider in `src/payments/payments.service.ts` (the current one is a test stub) and handle its webhooks.
- Fill in the highlighted placeholders on the policy pages (`frontend/src/lib/legal.tsx`): legal name, jurisdiction, contact emails, sales tax.
- If you change fees or payout timing in **Admin → Settings**, update the policy text to match.
- Remove `OTP_FIXED_CODE`, set `MAIL_DRIVER=resend`, and sign in on the website with your own email to confirm codes arrive.
- Run the checks in the root `readme.md` against a staging database.
