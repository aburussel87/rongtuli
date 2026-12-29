import { ed25519, x25519 } from '@noble/curves/ed25519.js';
import { b64, concat, hex, hkdf, random, sha256, utf8, type Bytes } from './bytes';
import { box, CantOpen, unbox } from './box';

/** A member's own keys. They never leave the device unlocked. */
export interface AccountKeys {
  userId: string;
  x: Bytes;
  ed: Bytes;
  publicX: Bytes;
  publicEd: Bytes;
}

export const keysFrom = (userId: string, x: Bytes, ed: Bytes): AccountKeys => ({
  userId,
  x,
  ed,
  publicX: new Uint8Array(x25519.getPublicKey(x)),
  publicEd: new Uint8Array(ed25519.getPublicKey(ed)),
});
export const newKeys = (userId: string) => keysFrom(userId, random(32), random(32));

/** Signs the lines of a statement. */
export const sign = (keys: Pick<AccountKeys, 'ed'>, lines: string[]): string => b64(ed25519.sign(utf8(lines.join('\n')), keys.ed));
export const verify = (publicEd: Bytes, lines: string[], signature: Bytes): boolean => {
  try {
    return ed25519.verify(signature, utf8(lines.join('\n')), publicEd);
  } catch {
    return false;
  }
};

const about = (userId: string, publicX: string, publicEd: string) => `tulio/1/backup|${userId}|${publicX}|${publicEd}`;
const backupKey = (recovery: Bytes, userId: string) => hkdf(recovery, utf8(userId), 'tulio/1/backup');

export const lockBackup = async (keys: AccountKeys, recovery: Bytes): Promise<Bytes> =>
  box(await backupKey(recovery, keys.userId), concat(keys.x, keys.ed), about(keys.userId, b64(keys.publicX), b64(keys.publicEd)));

/** `publicX` and `publicEd` as the API gives them: the backup only opens when it belongs to them. */
export async function openBackup(userId: string, recovery: Bytes, backup: Bytes, publicX: string, publicEd: string): Promise<AccountKeys> {
  const seeds = await unbox(await backupKey(recovery, userId), backup, about(userId, publicX, publicEd));
  const keys = keysFrom(userId, seeds.slice(0, 32), seeds.slice(32));
  if (seeds.length !== 64 || b64(keys.publicX) !== publicX || b64(keys.publicEd) !== publicEd) throw new CantOpen();
  return keys;
}

export const signKeys = async (keys: AccountKeys, backup: Bytes) =>
  sign(keys, ['tulio/1/keys', keys.userId, b64(keys.publicX), b64(keys.publicEd), hex(await sha256(backup))]);
export const signRecovery = async (keys: AccountKeys, number: number, backup: Bytes) =>
  sign(keys, ['tulio/1/recovery', keys.userId, String(number), hex(await sha256(backup))]);

/** What two people compare to be sure they have each other's real keys. */
export async function safetyCode(publicX: string, publicEd: string): Promise<string> {
  const hash = await sha256(utf8(`tulio/1/safety|${publicX}|${publicEd}`));
  return hex(hash.subarray(0, 10)).match(/.{4}/g)!.join(' ');
}
