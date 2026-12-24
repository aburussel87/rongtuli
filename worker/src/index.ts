/**
 * Hands out artwork pictures from the private bucket.
 *
 *   /pictures/<yyyy>/<mm>/<uuid>?e=…&s=…       sealed: only for Tulio's own pages, not a usable image
 *   /pictures/<yyyy>/<mm>/<uuid>.webp?e=…&s=…  open: a normal image, when the artist allows downloads
 *
 * The API signs every address (backend/src/artworks/picture-url.ts) and decides which kind it is.
 * Only the folder with the shown pictures can be reached: full photos and paid files never can.
 */
interface Env {
  BUCKET: R2Bucket;
  /** Origins of the site and the admin panel, separated by commas. */
  SITES: string;
  PICTURES_SIGNING_KEY: string;
}

const DAY = 86_400_000;
const ADDRESS = /^\/pictures\/(\d{4}\/\d{2}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(\.webp)?$/;
const refuse = (status: number, text: string) => new Response(text, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Origin' } });

export default {
  async fetch(request, env): Promise<Response> {
    if (request.method !== 'GET') return refuse(405, 'Method not allowed');
    const url = new URL(request.url);
    const match = ADDRESS.exec(url.pathname);
    if (!match) return refuse(404, 'Not found');
    const [, name, ext] = match;
    const open = !!ext;

    // Browsers send Origin when a page's own code asks, never when a link is opened.
    const origin = request.headers.get('Origin') ?? '';
    if (!open && !env.SITES.split(',').includes(origin)) return refuse(403, 'The artist does not allow downloading this picture');

    const expires = url.searchParams.get('e') ?? '';
    if (!(await signed(`${name}${ext ?? ''}:${expires}`, url.searchParams.get('s') ?? '', env.PICTURES_SIGNING_KEY)) || Number(expires) * DAY < Date.now()) {
      return refuse(403, 'This link has expired');
    }

    const file = await env.BUCKET.get(`private/artworks/${name}.webp`);
    if (!file) return refuse(404, 'Not found');
    const headers = new Headers({
      'Cache-Control': `private, max-age=${open ? 3600 : 172_800}`,
      'Content-Type': open ? 'image/webp' : 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noimageindex',
      Vary: 'Origin',
    });
    if (open) return new Response(file.body, { headers });
    headers.set('Access-Control-Allow-Origin', origin);
    return new Response(seal(new Uint8Array(await file.arrayBuffer())), { headers });
  },
} satisfies ExportedHandler<Env>;

async function signed(text: string, signature: string, secret: string): Promise<boolean> {
  if (!secret || !/^[\w-]{43}$/.test(signature)) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bytes = Uint8Array.from(atob(signature.replace(/-/g, '+').replace(/_/g, '/') + '='), (c) => c.charCodeAt(0));
  return crypto.subtle.verify('HMAC', key, bytes, enc.encode(text));
}

/** Same as backend/src/artworks/seal.util.ts; the site undoes it in components/picture/unseal.ts. */
function seal(picture: Uint8Array): Uint8Array {
  const key = crypto.getRandomValues(new Uint8Array(16));
  const out = new Uint8Array(picture.length + 16);
  out.set(key);
  for (let i = 0; i < picture.length; i++) out[i + 16] = picture[i] ^ key[i & 15] ^ ((i * 31) & 255);
  return out;
}
