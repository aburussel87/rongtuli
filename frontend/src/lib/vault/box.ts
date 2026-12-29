import { x25519 } from '@noble/curves/ed25519.js';
import { concat, hkdf, random, utf8, type Bytes } from './bytes';

const VERSION = 1;
/** Locked with another key, changed on the way, or made by a newer version. */
export class CantOpen extends Error {
  constructor(message = 'This can’t be opened with that key') {
    super(message);
  }
}

export const aesKey = (key: Bytes) => crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function box(key: Bytes, plain: Bytes, about: string): Promise<Bytes> {
  const iv = random(12);
  const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(about) }, await aesKey(key), plain);
  return concat(Uint8Array.of(VERSION), iv, new Uint8Array(locked));
}

export async function unbox(key: Bytes, boxed: Bytes, about: string): Promise<Bytes> {
  if (boxed.length < 29 || boxed[0] !== VERSION) throw new CantOpen();
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: boxed.subarray(1, 13), additionalData: utf8(about) }, await aesKey(key), boxed.subarray(13));
    return new Uint8Array(plain);
  } catch {
    throw new CantOpen();
  }
}

/** Refuses points that give the same secret for everybody. */
function agree(secret: Bytes, other: Bytes): Bytes {
  try {
    return new Uint8Array(x25519.getSharedSecret(secret, other));
  } catch {
    throw new CantOpen('This public key is not valid');
  }
}
const sealKey = (shared: Bytes, from: Bytes, to: Bytes) => hkdf(shared, concat(from, to), 'tulio/1/seal');

/** Locks something so only the owner of the public key `to` can open it. */
export async function seal(to: Bytes, plain: Bytes, about: string): Promise<Bytes> {
  const secret = random(32);
  const from = new Uint8Array(x25519.getPublicKey(secret));
  return concat(Uint8Array.of(VERSION), from, await box(await sealKey(agree(secret, to), from, to), plain, about));
}

export async function unseal(secret: Bytes, sealed: Bytes, about: string): Promise<Bytes> {
  if (sealed.length < 62 || sealed[0] !== VERSION) throw new CantOpen();
  const from = sealed.slice(1, 33);
  const to = new Uint8Array(x25519.getPublicKey(secret));
  return unbox(await sealKey(agree(secret, from), from, to), sealed.slice(33), about);
}
