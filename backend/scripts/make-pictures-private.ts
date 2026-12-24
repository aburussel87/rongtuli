/**
 * Moves files out of the public bucket into S3_PRIVATE_BUCKET_NAME: everything under private/, and
 * the artwork pictures of this database (artworks/… → private/artworks/…).
 *
 *   npm run storage:make-private              # dry run
 *   npm run storage:make-private -- --apply   # copy, check, update the database, delete the old file
 *
 * Deploy the API with S3_PRIVATE_BUCKET_NAME first: localhost and the live site share the public
 * bucket, so running this earlier takes private/ files away from a live API that can't find them.
 * Use storage:make-private:live for the live database. Safe to re-run. Links to the old public files stop working;
 * purge the Cloudflare cache of the public domain afterwards, or cached copies stay for a while.
 */
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PrismaClient } from '@prisma/client';

const APPLY = process.argv.includes('--apply');
const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};
const from = need('S3_BUCKET_NAME');
const to = need('S3_PRIVATE_BUCKET_NAME');
if (from === to) throw new Error('S3_PRIVATE_BUCKET_NAME must be another bucket');
const s3 = new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: need('S3_ENDPOINT'),
  credentials: { accessKeyId: need('S3_ACCESS_KEY_ID'), secretAccessKey: need('S3_SECRET_ACCESS_KEY') },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
const prisma = new PrismaClient({ datasourceUrl: need('DIRECT_URL') });

async function copy(oldKey: string, newKey: string) {
  const file = await s3.send(new GetObjectCommand({ Bucket: from, Key: oldKey }));
  const body = Buffer.from(await file.Body!.transformToByteArray());
  await s3.send(new PutObjectCommand({ Bucket: to, Key: newKey, Body: body, ContentType: file.ContentType, CacheControl: 'private, no-store' }));
  const { ContentLength } = await s3.send(new HeadObjectCommand({ Bucket: to, Key: newKey }));
  if (ContentLength !== body.length) throw new Error(`${newKey} was not copied completely`);
}
const removeOld = (Key: string) => s3.send(new DeleteObjectCommand({ Bucket: from, Key }));

async function main() {
  let privateFiles = 0;
  for (let token: string | undefined; ; ) {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: from, Prefix: 'private/', ContinuationToken: token }));
    for (const { Key } of page.Contents ?? []) {
      privateFiles++;
      if (!APPLY) continue;
      await copy(Key!, Key!);
      await removeOld(Key!);
    }
    token = page.NextContinuationToken;
    if (!token) break;
  }
  const pictures = await prisma.artworkImage.findMany({ where: { path: { startsWith: 'artworks/' } }, select: { id: true, path: true } });
  if (APPLY) {
    for (const { id, path } of pictures) {
      const moved = `private/${path}`;
      await copy(path, moved);
      const { count } = await prisma.artworkImage.updateMany({ where: { id, path }, data: { path: moved } });
      // Zero when the artist replaced it just now; then the copy isn't needed.
      if (count) await removeOld(path);
      else await s3.send(new DeleteObjectCommand({ Bucket: to, Key: moved }));
    }
  }
  console.log(`${APPLY ? 'Moved' : 'Would move'} ${privateFiles} private files and ${pictures.length} artwork pictures from "${from}" to "${to}".`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
