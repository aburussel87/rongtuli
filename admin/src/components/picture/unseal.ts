/* Copied from frontend/src/components/picture/unseal.ts by scripts/sync-shared.ts. Edit it there. */
/** Undoes `seal` in backend/src/artworks/seal.util.ts. */
export function unseal(sealed: ArrayBuffer): Blob {
  const b = new Uint8Array(sealed);
  const key = b.slice(0, 16);
  const out = b.slice(16);
  for (let i = 0; i < out.length; i++) out[i] ^= key[i & 15] ^ ((i * 31) & 255);
  return new Blob([out], { type: 'image/webp' });
}
