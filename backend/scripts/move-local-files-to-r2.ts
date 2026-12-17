/**
 * One-off: moves images saved by the old local-disk storage (./uploads and ./private) into
 * Cloudflare R2, in the new per-type folders, and rewrites the database links.
 *
 *   npm run storage:move-to-r2            # dry run: lists what would change
 *   npm run storage:move-to-r2 -- --apply # uploads and updates the database
 *
 * Safe to re-run: rows already pointing at R2 are skipped. It never deletes local files; remove
 * ./uploads and ./private yourself once the site shows every image.
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PrismaClient } from '@prisma/client';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const APPLY = process.argv.includes('--apply');
const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

const PUBLIC_DIR = resolve(process.cwd(), 'uploads');
const PRIVATE_DIR = resolve(process.cwd(), 'private');
const publicBucket = need('S3_BUCKET_NAME');
const privateBucket = process.env.S3_PRIVATE_BUCKET_NAME || publicBucket;
const publicBase = need('S3_PUBLIC_URL').replace(/\/+$/, '');
const s3 = new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: need('S3_ENDPOINT'),
  credentials: { accessKeyId: need('S3_ACCESS_KEY_ID'), secretAccessKey: need('S3_SECRET_ACCESS_KEY') },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
const prisma = new PrismaClient({ datasourceUrl: need('DIRECT_URL') });

const MIME: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif' };
const ASSET_FOLDER = { REFERENCE: 'references', SKETCH: 'sketches', PREVIEW: 'previews', FINAL: 'finals' } as const;
/** Old local URLs looked like http://host:4000/uploads/<path>. */
const LOCAL_URL = /^https?:\/\/[^/]+\/uploads\//;

let planned = 0;
async function put(fromDir: string, oldPath: string, key: string, priv: boolean) {
  planned++;
  console.log(`${APPLY ? 'upload' : 'would upload'} ${oldPath} → ${priv ? `${privateBucket}:` : ''}${key}`);
  if (!APPLY) return;
  const full = resolve(join(fromDir, oldPath));
  if (!full.startsWith(fromDir + '/')) throw new Error(`Bad path ${oldPath}`);
  const body = await readFile(full);
  await s3.send(
    new PutObjectCommand({
      Bucket: priv ? privateBucket : publicBucket,
      Key: key,
      Body: body,
      ContentType: MIME[extname(key).toLowerCase()] ?? 'application/octet-stream',
      CacheControl: priv ? 'private, no-store' : 'public, max-age=31536000, immutable',
    }),
  );
}
const publicUrl = (key: string) => `${publicBase}/${key}`;

async function main() {
  console.log(APPLY ? 'Moving files to R2…' : 'Dry run (add --apply to make changes)…');

  // Public images keep their key (artworks/…, avatars/…, banners/…); only the URL changes.
  for (const img of await prisma.artworkImage.findMany({ where: { url: { startsWith: 'http' } } })) {
    if (!LOCAL_URL.test(img.url)) continue;
    await put(PUBLIC_DIR, img.path, img.path, false);
    if (APPLY) await prisma.artworkImage.update({ where: { id: img.id }, data: { url: publicUrl(img.path) } });
  }
  for (const u of await prisma.user.findMany({ where: { OR: [{ avatarPath: { not: null } }, { bannerPath: { not: null } }] } })) {
    const data: { avatarUrl?: string; bannerUrl?: string } = {};
    if (u.avatarPath && u.avatarUrl && LOCAL_URL.test(u.avatarUrl)) {
      await put(PUBLIC_DIR, u.avatarPath, u.avatarPath, false);
      data.avatarUrl = publicUrl(u.avatarPath);
    }
    if (u.bannerPath && u.bannerUrl && LOCAL_URL.test(u.bannerUrl)) {
      await put(PUBLIC_DIR, u.bannerPath, u.bannerPath, false);
      data.bannerUrl = publicUrl(u.bannerPath);
    }
    if (APPLY && Object.keys(data).length) await prisma.user.update({ where: { id: u.id }, data });
  }
  // Order snapshots copied the image URL at purchase time.
  for (const item of await prisma.orderItem.findMany({ where: { imageUrl: { not: null } } })) {
    if (!item.imageUrl || !LOCAL_URL.test(item.imageUrl)) continue;
    planned++;
    const next = item.imageUrl.replace(LOCAL_URL, `${publicBase}/`);
    console.log(`${APPLY ? 'relink' : 'would relink'} order item ${item.id}`);
    if (APPLY) await prisma.orderItem.update({ where: { id: item.id }, data: { imageUrl: next } });
  }

  // Private files move under private/<folder>/…
  for (const a of await prisma.artwork.findMany({ where: { downloadPath: { not: null } } })) {
    if (!a.downloadPath || a.downloadPath.startsWith('private/')) continue;
    const key = `private/${a.downloadPath}`; // downloads/… → private/downloads/…
    await put(PRIVATE_DIR, a.downloadPath, key, true);
    if (APPLY) await prisma.artwork.update({ where: { id: a.id }, data: { downloadPath: key } });
  }
  for (const asset of await prisma.commissionAsset.findMany()) {
    if (asset.path.startsWith('private/')) continue;
    const rest = asset.path.replace(/^commissions\//, '');
    const key = `private/commissions/${ASSET_FOLDER[asset.kind]}/${rest}`;
    await put(PRIVATE_DIR, asset.path, key, true);
    if (APPLY) await prisma.commissionAsset.update({ where: { id: asset.id }, data: { path: key } });
  }

  console.log(planned ? `${APPLY ? 'Done' : 'Would change'}: ${planned} item(s).` : 'Nothing to move: everything already points at R2.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
