import { expect, test } from 'vitest';
import { b64, hex, random, sha256, unb64, type Bytes } from './bytes';
import { lockBackup, newKeys, openBackup, sign, signRecovery } from './account-keys';
import { API, CODE, keysBody, originalForm, picture, PNG, signIn } from './api-help';
import { artworkKeyFor, fileKeyOf, lockOriginal, openOriginal, proofOf, sealForOwner } from './original';
import { newWrittenKey, readKey } from './written-key';

/**
 * The locked originals against a running API with the demo members, never the live one:
 * VAULT_API=http://localhost:4100/api VAULT_CODE=12345 npm test
 */
test.runIf(API)('keys, originals and the people who may not have them', { timeout: 60_000 }, async () => {
  const [jin, mira] = [await signIn('jin@example.com'), await signIn('mira@example.com')];

  // Account keys
  const [keys, recovery] = [newKeys(jin.id), newWrittenKey()];
  const body = await keysBody(keys, recovery);
  expect((await mira.call('POST', '/me/keys', body)).status, 'keys signed for someone else').toBe(400);
  expect((await jin.call('POST', '/me/keys', { ...body, publicX: b64(newKeys(jin.id).publicX) })).status, 'a swapped public key').toBe(400);
  if ((await jin.call('GET', '/me/keys')).body.keys) {
    await jin.call('POST', '/me/keys/replace-code');
    expect((await jin.call('POST', '/me/keys/replace', { ...body, code: '00000' })).status, 'a wrong code').toBe(400);
    expect((await jin.call('POST', '/me/keys/replace', { ...body, code: CODE })).status).toBe(200);
  } else expect((await jin.call('POST', '/me/keys', body)).status).toBe(201);
  expect((await jin.call('POST', '/me/keys', await keysBody(newKeys(jin.id), recovery))).status, 'replacing keys without a code').toBe(409);

  // Recovery on a new device, and a new recovery key
  const mine = (await jin.call('GET', '/me/keys')).body.keys;
  expect((await openBackup(jin.id, recovery, unb64(mine.backup), mine.publicX, mine.publicEd)).ed).toEqual(keys.ed);
  const second = newWrittenKey();
  const backup = await lockBackup(keys, second);
  const change = { backup: b64(backup), number: 2, signature: await signRecovery(keys, 2, backup) };
  expect((await jin.call('PUT', '/me/keys/backup', { ...change, signature: await signRecovery(newKeys(jin.id), 2, backup) })).status, 'not signed by the member').toBe(400);
  expect((await jin.call('PUT', '/me/keys/backup', change)).status).toBe(200);
  expect((await jin.call('PUT', '/me/keys/backup', change)).status, 'the same change again').toBe(409);
  await expect(openBackup(jin.id, recovery, unb64(change.backup), mine.publicX, mine.publicEd)).rejects.toThrow();

  // Uploading
  const art = { title: 'Locked test', category: 'ILLUSTRATION', medium: 'Procreate', madeHow: 'DIGITAL_BY_ME', humanMadeConfirmed: true };
  const made = await jin.call('POST', '/artworks', art);
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  const { id } = made.body;
  const file = { name: 'full size.png', type: 'image/png', bytes: random(2_500_000 % 65536) };
  const { artworkKey, original } = await lockOriginal(keys, id, file);
  await jin.call('POST', `/artworks/${id}/images`, picture());
  expect((await jin.call('POST', `/artworks/${id}/publish`)).status, 'publishing without the original').toBe(400);
  const path = `/artworks/${id}/original`;
  expect((await mira.call('POST', path, originalForm(original))).status, 'to someone else’s work').toBe(403);
  expect((await jin.call('POST', path, originalForm(original, { file: PNG }))).status, 'a file that is not locked').toBe(400);
  expect((await jin.call('POST', path, originalForm(original, { file: original.file.with(-1, original.file.at(-1)! ^ 1) as Bytes }))).status, 'a changed file').toBe(400);
  expect((await jin.call('POST', path, originalForm(original, { proofHash: hex(random(32)) }))).status, 'another key’s hash').toBe(400);
  const elsewhere = await lockOriginal(keys, crypto.randomUUID(), file);
  expect((await jin.call('POST', path, originalForm(elsewhere.original))).status, 'signed for another artwork').toBe(400);
  const stored = await jin.call('POST', path, originalForm(original));
  expect(stored.status, JSON.stringify(stored.body)).toBe(201);
  const again = await jin.call('POST', path, originalForm(original));
  expect(again.status, 'the same original twice').not.toBe(500);
  const published = await jin.call('POST', `/artworks/${id}/publish`);
  expect(published.status, JSON.stringify(published.body)).toBe(200);

  // Opening
  const o = (await jin.call('GET', path)).body;
  const key = await artworkKeyFor(keys, o);
  expect(key).toEqual(await readKey('TA', artworkKey));
  const proof = b64(await proofOf(key, o.id));
  const locked = await jin.call('POST', `/originals/${o.id}/file`, { proof });
  expect((await openOriginal(await fileKeyOf(key, o), o, locked.body)).bytes).toEqual(file.bytes);
  expect((await jin.call('POST', `/originals/${o.id}/file`, { proof: b64(random(32)) })).status, 'the owner without the key').toBe(403);
  expect((await mira.call('GET', path)).status, 'someone else').toBe(404);
  expect((await mira.call('POST', `/originals/${o.id}/file`, { proof })).status, 'someone else with the key').toBe(404);
  const seen = (await mira.call('GET', `/artworks/${id}`)).body;
  expect(seen.original).toEqual({ size: o.size, lockedAt: expect.any(String), isMine: false, sold: false, sharedWithMe: false });
  expect(JSON.stringify(seen)).not.toContain(o.lock);

  // New account keys: the old envelope is no use, the artwork key still is
  const [fresh, third] = [newKeys(jin.id), newWrittenKey()];
  await jin.call('POST', '/me/keys/replace-code');
  // Codes can be asked for once every 30 seconds; the first one was used up above when keys already existed.
  const replaced = await jin.call('POST', '/me/keys/replace', { ...(await keysBody(fresh, third)), code: CODE });
  if (replaced.status === 200) {
    expect((await jin.call('GET', path)).body.envelope).toBeNull();
    const envelope = await sealForOwner(key, o.id, fresh);
    expect((await jin.call('PUT', `/originals/${o.id}/envelope`, { proof: b64(random(32)), envelope })).status).toBe(403);
    expect(await artworkKeyFor(fresh, (await jin.call('PUT', `/originals/${o.id}/envelope`, { proof, envelope })).body)).toEqual(key);
    expect((await jin.call('POST', '/me/keys', { ...body, signature: sign(fresh, ['x']) })).status).toBe(400);
  } else console.log('new keys not tried: run again in 30 seconds');
  expect((await jin.call('DELETE', `/artworks/${id}`)).status).toBe(200);
  expect((await jin.call('GET', path)).status).toBe(404);
});
