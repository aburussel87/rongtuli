import { randomBytes } from 'node:crypto';

/**
 * Mixes a picture's bytes with a random key sent in front of them, so that a saved response or an
 * opened link is not a picture. The site undoes it (frontend/src/components/picture/unseal.ts) and
 * draws the result. This is a hurdle, not encryption: whoever can see a picture can always copy it.
 */
export function seal(picture: Buffer): Buffer {
  const key = randomBytes(16);
  const out = Buffer.allocUnsafe(picture.length + 16);
  key.copy(out);
  for (let i = 0; i < picture.length; i++) out[i + 16] = picture[i] ^ key[i & 15] ^ ((i * 31) & 255);
  return out;
}
