# Picture Worker

Serves artwork pictures from the private R2 bucket at `https://pictures.tulio.bd`, so they don't pass through Render and Vercel. The API signs every address (`backend/src/artworks/picture-url.ts`); this Worker checks it.

| Address | Who gets it | What they get |
|---|---|---|
| `/pictures/<yyyy>/<mm>/<uuid>?e=…&s=…` | Only pages listed in `SITES` | Sealed bytes, drawn by `components/picture/` |
| `/pictures/<yyyy>/<mm>/<uuid>.webp?e=…&s=…` | Anyone with the link, when the artist allows downloads | A normal image |

A pass lasts one to two days. Turning free download off, unpublishing or removing an artwork gives an open picture a new file name, so old links stop working at once. Only `private/artworks/` can be reached: never full photos, paid files, chats or commissions.

## Set up

1. Deploy the API with `S3_PRIVATE_BUCKET_NAME`, then move the files (`backend/docs/DEPLOYMENT.md`, step 2). The Worker only reads the private bucket.
2. Check `bucket_name` in `wrangler.jsonc`.
3. In this folder:

   ```bash
   npm install
   npx wrangler login
   npm run deploy
   openssl rand -base64 48                       # the signing key
   npx wrangler secret put PICTURES_SIGNING_KEY  # paste it
   ```

4. On the API set the same `PICTURES_SIGNING_KEY`, and `PICTURES_URL=https://pictures.tulio.bd`.

To go back, remove `PICTURES_URL` from the API: it then serves the pictures itself, as it does on localhost.
