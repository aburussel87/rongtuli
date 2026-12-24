import { createHmac } from 'node:crypto';

const DAY = 86_400_000;
const STORED = /^\/api\/pictures\/[0-9a-f-]{36}\/(\d{4})-(\d{2})-([0-9a-f-]{36})(\.webp)?$/;

/**
 * Address of a displayed picture, as stored in the database. Pictures live in the private bucket and
 * have no link of their own: they are readable (`.webp`) only when the artist allows free downloads.
 * The last part names the file, so it changes with every new copy.
 */
export function pictureUrl(imageId: string, path: string, open: boolean): string {
  const file = /(\d{4})\/(\d{2})\/([0-9a-f-]{36})\.\w+$/.exec(path);
  return `/api/pictures/${imageId}/${file ? file.slice(1).join('-') : 'v1'}${open ? '.webp' : ''}`;
}

/**
 * JSON replacer for every answer of the API: stored addresses become signed ones on the Cloudflare
 * Worker (worker/), which reads the bucket itself so pictures don't pass through this server. The
 * pass holds for one to two days and stays the same all day, so browsers can cache the picture.
 */
export const signPictures = (base: string, secret: string) => (_key: string, value: unknown) => {
  if (typeof value !== 'string' || !value.startsWith('/api/pictures/')) return value;
  const m = STORED.exec(value);
  if (!m) return value;
  const name = `${m[1]}/${m[2]}/${m[3]}${m[4] ?? ''}`;
  const expires = Math.floor(Date.now() / DAY) + 2;
  return `${base}/pictures/${name}?e=${expires}&s=${createHmac('sha256', secret).update(`${name}:${expires}`).digest('base64url')}`;
};
