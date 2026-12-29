import { concat, hkdf, random, utf8, type Bytes } from './bytes';
import { aesKey, CantOpen } from './box';

const MAGIC = utf8('TULIOART');
const VERSION = 1;
const HEADER = 28;
const CHUNK = 1024 * 1024;
const TAG = 16;

const fileKeyFor = async (fileKey: Bytes, id: string) => aesKey(await hkdf(fileKey, utf8(id), 'tulio/1/file'));

function nonce(start: Bytes, number: number, last: boolean): Bytes {
  const n = new Uint8Array(12);
  n.set(start);
  const view = new DataView(n.buffer);
  view.setUint32(7, number);
  view.setUint8(11, last ? 1 : 0);
  return n;
}

export async function lockFile(plain: Bytes, fileKey: Bytes, id: string, chunk = CHUNK): Promise<Bytes> {
  if (!plain.length) throw new Error('This file is empty');
  const header = new Uint8Array(HEADER);
  const view = new DataView(header.buffer);
  header.set(MAGIC);
  view.setUint8(8, VERSION);
  view.setUint32(9, chunk);
  view.setUint32(13, Math.floor(plain.length / 2 ** 32));
  view.setUint32(17, plain.length % 2 ** 32);
  const start = random(7);
  header.set(start, 21);
  const key = await fileKeyFor(fileKey, id);
  const parts: Uint8Array[] = [header];
  for (let at = 0, i = 0; at < plain.length; at += chunk, i++) {
    const iv = nonce(start, i, at + chunk >= plain.length);
    parts.push(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, key, plain.subarray(at, at + chunk))));
  }
  return concat(...parts);
}

export async function openFile(locked: Bytes, fileKey: Bytes, id: string): Promise<Bytes> {
  const damaged = () => new CantOpen('This file is damaged or locked with another key');
  if (locked.length <= HEADER + TAG || !MAGIC.every((b, i) => locked[i] === b) || locked[8] !== VERSION) throw damaged();
  const header = locked.slice(0, HEADER);
  const view = new DataView(header.buffer);
  const chunk = view.getUint32(9);
  const size = view.getUint32(13) * 2 ** 32 + view.getUint32(17);
  const start = header.slice(21);
  // The size is checked before any memory is set aside for it.
  if (!chunk || !size || locked.length !== HEADER + size + Math.ceil(size / chunk) * TAG) throw damaged();
  const key = await fileKeyFor(fileKey, id);
  const plain = new Uint8Array(size);
  for (let at = 0, from = HEADER, i = 0; at < size; at += chunk, from += chunk + TAG, i++) {
    const last = at + chunk >= size;
    try {
      const part = locked.subarray(from, last ? undefined : from + chunk + TAG);
      plain.set(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce(start, i, last), additionalData: header }, key, part)), at);
    } catch {
      throw damaged();
    }
  }
  return plain;
}
