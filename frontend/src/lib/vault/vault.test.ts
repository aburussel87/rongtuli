import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { keysFrom, lockBackup, newKeys, openBackup, safetyCode, signKeys, verify } from './account-keys';
import { seal, unseal } from './box';
import { b64, concat, hex, random, sha256, unb64, type Bytes } from './bytes';
import { lockFile, openFile } from './locked-file';
import { artworkKeyFor, fileKeyOf, lockOriginal, openOriginal, proofOf } from './original';
import { newWrittenKey, readKey, writeKey } from './written-key';

const store = new URL('../../../../crypto/vectors.json', import.meta.url);
const pattern = (n: number): Bytes => Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) % 256);
const name = 'ছবি “final”.png';

/** Examples for the app to open. `VECTORS=write npm test` makes new ones. */
async function make() {
  const [user, artwork] = ['6a1f0f5e-3f0c-4b8e-9d2a-5a4f1c2b3d4e', '0b9d6c1e-7a52-4c55-8f7e-2d3c4b5a6978'];
  const [keys, recovery] = [newKeys(user), newWrittenKey()];
  const backup = await lockBackup(keys, recovery);
  const { artworkKey, original } = await lockOriginal(keys, artwork, { name, type: 'image/png', bytes: pattern(3000) });
  const { id, lock, about, envelope } = original;
  return {
    userId: user,
    artworkId: artwork,
    publicX: b64(keys.publicX),
    publicEd: b64(keys.publicEd),
    safetyCode: await safetyCode(b64(keys.publicX), b64(keys.publicEd)),
    recoveryKey: await writeKey('TR', recovery),
    backup: b64(backup),
    keysSignature: await signKeys(keys, backup),
    artworkKey,
    original: { id, lock, about, envelope },
    proofHash: original.proofHash,
    createSignature: original.signature,
    file: b64(original.file),
  };
}
type Examples = Awaited<ReturnType<typeof make>>;

async function opens(v: Examples) {
  const keys = await openBackup(v.userId, (await readKey('TR', v.recoveryKey))!, unb64(v.backup), v.publicX, v.publicEd);
  expect(await safetyCode(v.publicX, v.publicEd)).toBe(v.safetyCode);
  expect(verify(keys.publicEd, ['tulio/1/keys', v.userId, v.publicX, v.publicEd, hex(await sha256(unb64(v.backup)))], unb64(v.keysSignature))).toBe(true);
  const artworkKey = await artworkKeyFor(keys, v.original);
  expect(await writeKey('TA', artworkKey)).toBe(v.artworkKey);
  expect(hex(await sha256(await proofOf(artworkKey, v.original.id)))).toBe(v.proofHash);
  const file = unb64(v.file);
  const opened = await openOriginal(await fileKeyOf(artworkKey, v.original), v.original, file);
  expect(opened.bytes).toEqual(pattern(3000));
  expect(opened.facts.name).toBe(name);
  const lines = ['tulio/1/create', v.original.id, v.artworkId, v.userId, hex(await sha256(file)), v.proofHash, hex(await sha256(unb64(v.original.about)))];
  expect(verify(keys.publicEd, lines, unb64(v.createSignature))).toBe(true);
  expect(verify(keys.publicEd, lines.with(2, v.userId), unb64(v.createSignature))).toBe(false);
}

const read = () => (existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : {}) as { website: Examples; app: Examples };
test.runIf(process.env.VECTORS === 'write')('makes examples for the app', async () => writeFileSync(store, `${JSON.stringify({ ...read(), website: await make() }, null, 2)}\n`));
test('opens what the app locked', () => opens(read().app));
test('opens what the website locked', async () => opens(await make()));

test('written keys: spelling is forgiving, mistakes are not', async () => {
  const key = newWrittenKey();
  const written = await writeKey('TA', key);
  expect(written).toMatch(/^TA(-[0-9A-HJKMNP-TV-Z]{4}){9}$/);
  expect(await readKey('TA', ` ${written.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l')} `)).toEqual(key);
  expect(await readKey('TA', written.slice(3))).toEqual(key);
  expect(await readKey('TR', written)).toBeNull();
  for (let i = 3; i < written.length; i++)
    if (written[i] !== '-') expect(await readKey('TA', written.slice(0, i) + (written[i] === '7' ? '8' : '7') + written.slice(i + 1)), `letter ${i}`).toBeNull();
});

test('files of every size, in chunks', async () => {
  const key = random(32);
  for (const size of [1, 99, 100, 101, 200, 250]) expect(await openFile(await lockFile(pattern(size), key, 'id', 100), key, 'id')).toEqual(pattern(size));
  await expect(lockFile(new Uint8Array(0), key, 'id')).rejects.toThrow();
});

test('a changed file does not open', async () => {
  const key = random(32);
  const locked = await lockFile(pattern(250), key, 'id', 100);
  for (const at of [0, 8, 9, 20, 25, 28, 143, 144, 200, locked.length - 1]) await expect(openFile(locked.with(at, locked[at] ^ 1) as Bytes, key, 'id'), `byte ${at}`).rejects.toThrow();
  const part = (i: number) => locked.slice(28 + i * 116, 28 + (i + 1) * 116);
  await expect(openFile(concat(locked.slice(0, 28), part(1), part(0), part(2)), key, 'id')).rejects.toThrow();
  await expect(openFile(locked.slice(0, 28 + 232), key, 'id')).rejects.toThrow();
  await expect(openFile(concat(locked, Uint8Array.of(0)), key, 'id')).rejects.toThrow();
  await expect(openFile(locked, key, 'other')).rejects.toThrow();
  await expect(openFile(locked, random(32), 'id')).rejects.toThrow();
});

test('only the right person opens an envelope', async () => {
  const [anna, ben] = [newKeys('anna'), newKeys('ben')];
  const secret = Uint8Array.of(1, 2, 3);
  const sealed = await seal(anna.publicX, secret, 'x');
  expect(await unseal(anna.x, sealed, 'x')).toEqual(secret);
  await expect(unseal(ben.x, sealed, 'x')).rejects.toThrow();
  await expect(unseal(anna.x, sealed, 'y')).rejects.toThrow();
  await expect(seal(new Uint8Array(32), secret, 'x')).rejects.toThrow();
  await expect(openBackup('anna', newWrittenKey(), await lockBackup(anna, newWrittenKey()), b64(anna.publicX), b64(anna.publicEd))).rejects.toThrow();
  expect(keysFrom('anna', anna.x, anna.ed)).toEqual(anna);
});
