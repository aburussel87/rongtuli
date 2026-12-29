import { concat, random, sha256, utf8, type Bytes } from './bytes';

/** TR: a member's recovery key. TA: the key of one artwork. */
export type KeyKind = 'TR' | 'TA';

const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const BYTES = 20;
const LENGTH = 36;

export const newWrittenKey = () => random(BYTES);

/** The 20 bytes and 20 bits that catch typing mistakes, 5 bits to a letter. */
async function letters(kind: KeyKind, key: Bytes): Promise<string> {
  const all = concat(key, (await sha256(concat(utf8(`tulio/1/written|${kind}|`), key))).subarray(0, 3));
  let out = '';
  for (let i = 0; i < LENGTH; i++) {
    const bit = i * 5;
    const two = (all[bit >> 3] << 8) | (all[(bit >> 3) + 1] ?? 0);
    out += LETTERS[(two >> (11 - (bit & 7))) & 31];
  }
  return out;
}

export const writeKey = async (kind: KeyKind, key: Bytes): Promise<string> => `${kind}-${(await letters(kind, key)).match(/.{4}/g)!.join('-')}`;

/** Reads a key somebody typed or pasted. Null: a mistake in it, or another kind of key. */
export async function readKey(kind: KeyKind, text: string): Promise<Bytes | null> {
  let s = text.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (s.length === LENGTH + 2 && s.startsWith(kind)) s = s.slice(2);
  s = s.replace(/O/g, '0').replace(/[IL]/g, '1');
  if (s.length !== LENGTH) return null;
  const key = new Uint8Array(BYTES);
  for (let i = 0; i < BYTES * 8; i++) {
    const value = LETTERS.indexOf(s[Math.floor(i / 5)]);
    if (value < 0) return null;
    if ((value >> (4 - (i % 5))) & 1) key[i >> 3] |= 128 >> (i & 7);
  }
  return (await letters(kind, key)) === s ? key : null;
}
