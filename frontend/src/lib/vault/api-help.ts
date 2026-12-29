import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { lockBackup, signKeys, type AccountKeys } from './account-keys';
import { b64, unb64, type Bytes } from './bytes';
import type { NewOriginal } from './original';

/** Demo members talking to a running test API, for the tests next to this file. */
export const API = process.env.VAULT_API;
export const CODE = process.env.VAULT_CODE ?? '';

export type Answer = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Member {
  id: string;
  username: string;
  call: (method: string, path: string, body?: unknown) => Promise<Answer>;
}

/** Codes can be asked for once every 30 seconds. `VAULT_SESSIONS=file` keeps the sessions for the next run. */
const file = process.env.VAULT_SESSIONS;
const kept = (): Record<string, string> => (file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
async function cookieFor(email: string): Promise<string> {
  const json = { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' };
  await fetch(`${API}/auth/email-code`, { method: 'POST', headers: json, body: JSON.stringify({ email }) });
  const res = await fetch(`${API}/auth/email-code/verify`, { method: 'POST', headers: json, body: JSON.stringify({ email, code: CODE }) });
  const cookie = res.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error(`${email} could not sign in. Wait 30 seconds and run it again.`);
  if (file) writeFileSync(file, JSON.stringify({ ...kept(), [email]: cookie }));
  return cookie;
}

export async function signIn(email: string): Promise<Member> {
  const cookie = kept()[email] ?? (await cookieFor(email));
  const call = async (method: string, path: string, body?: unknown): Promise<Answer> => {
    const form = body instanceof FormData;
    const r = await fetch(API + path, { method, headers: { Cookie: cookie, 'X-Requested-With': 'fetch', ...(body && !form ? { 'Content-Type': 'application/json' } : {}) }, body: form ? body : body ? JSON.stringify(body) : undefined });
    const type = r.headers.get('content-type') ?? '';
    return { status: r.status, body: type.includes('json') ? await r.json() : new Uint8Array(await r.arrayBuffer()) };
  };
  const { id, username } = (await call('GET', '/auth/me')).body;
  return { id, username, call };
}

export const keysBody = async (keys: AccountKeys, recovery: Bytes) => {
  const backup = await lockBackup(keys, recovery);
  return { publicX: b64(keys.publicX), publicEd: b64(keys.publicEd), backup: b64(backup), signature: await signKeys(keys, backup) };
};
export const originalForm = (o: NewOriginal, change: Partial<NewOriginal> = {}) => {
  const { file, ...fields } = { ...o, ...change };
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v as string);
  fd.append('file', new Blob([file]), 'original');
  return fd;
};
export const PNG = unb64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg');
export const picture = () => {
  const fd = new FormData();
  fd.append('images', new Blob([PNG], { type: 'image/png' }), 'a.png');
  return fd;
};

