# Tulio

- `frontend/`: the website (Next.js)
- `rongtuli-app/`: the app for Android, iPhone and the web (Flutter)
- `admin/`: the admin panel (Next.js), staff only
- `backend/`: the API for all of them (NestJS, Prisma)
- `worker/`: serves protected pictures (Cloudflare Worker)

## Website and app together

Every new feature or change that members can see goes into **both** `frontend/` and `rongtuli-app/`, in the same piece of work. This covers new pages, options, texts, fixes and design changes.

- Same behaviour, same wording, same look, on phones and laptops.
- It is not done until both have it and both were checked. If one of them can't have it, say so and why.
- Legal and policy texts exist twice, in `frontend/src/lib/legal` and `rongtuli-app/lib/features/legal`. Change both.
- App users keep the old version until they install a new one, so the API must keep working with it.
- The admin panel has no app. Staff features go into `admin/` only.
