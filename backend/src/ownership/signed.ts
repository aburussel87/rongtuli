import { createHash, createPublicKey, timingSafeEqual, verify } from 'node:crypto';

/** The server's half of crypto/PROTOCOL.md: it only ever checks signatures and hashes. */

export const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
export const unb64 = (s: string): Buffer => Buffer.from(s, 'base64url');

/** Whether `lines` were signed with the private half of this Ed25519 key. */
export function isSigned(publicEd: string, lines: string[], signature: string): boolean {
  try {
    const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: publicEd }, format: 'jwk' });
    return verify(null, Buffer.from(lines.join('\n')), key, unb64(signature));
  } catch {
    return false;
  }
}

/** Compares two hex hashes without telling by its speed how far they agree. */
export const sameHash = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** What the next record names, so none can be changed, dropped or put in between later. */
export const linkOf = (r: { statement: string; signature: string | null }): string => sha256(`${r.statement}\n${r.signature ?? ''}`);
