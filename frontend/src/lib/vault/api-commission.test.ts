import { execSync } from 'node:child_process';
import { beforeAll, expect, test } from 'vitest';
import { newKeys, type AccountKeys } from './account-keys';
import { API, keysBody, originalForm, PNG, signIn, type Member } from './api-help';
import { b64, random } from './bytes';
import { artworkKeyFor, fileKeyOf, lockOriginal, openOriginal, proofOf } from './original';
import { handOver, openOffer, takeOver, type TransferFacts } from './transfer';
import { newWrittenKey } from './written-key';

/**
 * Jobs and commissions against a running test API, see api.test.ts. `VAULT_SQL`: a command that runs the SQL it is given
 * (days have to pass). `VAULT_TICK`: one that runs the API's timer once.
 */
const [SQL, TICK] = [process.env.VAULT_SQL, process.env.VAULT_TICK];
const on = !!API && !!SQL && !!TICK;
const sql = (q: string) => execSync(`${SQL} "${q}"`, { stdio: 'pipe' }).toString().trim();
const tick = () => execSync(TICK!, { stdio: 'pipe' });
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const shipping = { name: 'Lena', street: 'Road 5, House 12', city: 'Dhaka', postcode: '1209', country: 'Bangladesh' };
const file = (extra: Record<string, string> = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  fd.append('file', new Blob([PNG], { type: 'image/png' }), 'a.png');
  return fd;
};

let buyer: Member, artist: Member, artistKeys: AccountKeys, buyerKeys: AccountKeys;
beforeAll(async () => {
  if (!on) return;
  [buyer, artist] = [await signIn('lena@example.com'), await signIn('tomas@example.com')];
  artistKeys = newKeys(artist.id);
  expect((await artist.call('POST', '/me/keys', await keysBody(artistKeys, newWrittenKey()))).status, 'needs members without keys').toBe(201);
});

const experience = async () => (await buyer.call('GET', `/artists/${artist.username}`)).body.experience as { points: number; finished: number };
/** A job somebody was chosen for: a commission with a price and a date. */
async function hired(form: 'HARD_COPY' | 'DIGITAL' | undefined, dates: { due: number; delivery?: number }) {
  const job = await buyer.call('POST', '/jobs', { title: 'Commission test', description: 'A small river painting for the wall of my room.', category: 'ILLUSTRATION', budgetMinCents: 50_000, budgetMaxCents: 90_000, deadline: day(1), form, neededBy: day(20) });
  expect(job.status, JSON.stringify(job.body)).toBe(201);
  const offer = await artist.call('POST', `/jobs/${job.body.id}/apply`, { message: 'I paint rivers all the time, see my work.', priceCents: 60_000, dueDate: day(dates.due), deliveryDays: dates.delivery });
  if (offer.status >= 300) return { offer, id: '' };
  const seen = (await buyer.call('GET', `/jobs/${job.body.id}`)).body.applications[0];
  expect(seen.experience).toMatchObject({ points: expect.any(Number) });
  const { commissionId: id } = (await buyer.call('POST', `/jobs/${job.body.id}/applications/${seen.id}/choose`)).body;
  return { offer, id: id as string };
}
const facts = (t: { originalId: string; artwork: { id: string }; order: { id: string }; records: TransferFacts['records'] }): TransferFacts => ({ originalId: t.originalId, artworkId: t.artwork.id, orderId: t.order.id, records: t.records });
const see = async (m: Member, id: string) => (await m.call('GET', `/commissions/${id}`)).body;
const step = async (m: Member, id: string, path: string, body?: unknown, status = 200) => {
  const r = await m.call('POST', `/commissions/${id}/${path}`, body);
  expect(r.status, `${path}: ${JSON.stringify(r.body)}`).toBeOneOf(status === 200 ? [200, 201] : [status]);
  return r.body;
};
const toColour = async (id: string) => {
  await step(artist, id, 'sketch', file());
  return step(buyer, id, 'approve-sketch');
};

test.runIf(on)('a hard copy: delivery days come off, and it is posted', { timeout: 60_000 }, async () => {
  expect((await hired('HARD_COPY', { due: 2, delivery: 2 })).offer.status, 'no time left to work').toBe(400);
  const before = await experience();
  const { id } = await hired('HARD_COPY', { due: 9, delivery: 3 });
  let c = await see(artist, id);
  expect(c).toMatchObject({ form: 'HARD_COPY', deliveryDays: 3, shipTo: null });
  expect([c.dueDate.slice(0, 10), c.workDueDate.slice(0, 10)]).toEqual([day(9), day(6)]);
  await step(buyer, id, 'accept', undefined, 400);
  await step(buyer, id, 'accept', { shipping });
  expect((await see(artist, id)).shipTo).toEqual(shipping);
  c = await toColour(id);
  expect(c.workDueDate.slice(0, 10), 'the day the buyer looked at the sketch').toBe(day(7));
  expect((await artist.call('POST', `/artworks/${id}/original`, originalForm((await lockOriginal(artistKeys, id, { name: 'a', type: 'b', bytes: random(10) })).original))).status, 'an original of something to hold').toBe(409);
  c = await step(artist, id, 'preview', file({ carrier: 'Sundarban', trackingNumber: 'SB-1' }));
  expect(c).toMatchObject({ status: 'FINAL_PREVIEW', carrier: 'Sundarban', trackingNumber: 'SB-1', autoConfirmAt: null, actions: { uploadPreview: false, markArrived: true } });
  expect(c.stages[4]).toEqual({ label: 'On its way', state: 'current' });
  c = await step(artist, id, 'arrived');
  expect(c.autoConfirmAt).not.toBeNull();
  await step(artist, id, 'arrived', undefined, 409);
  await step(buyer, id, 'confirm');
  expect(await experience()).toEqual({ points: before.points + 125, finished: before.finished + 1 });
});

test.runIf(on)('a digital piece: locked, handed over and accepted, then paid out', { timeout: 60_000 }, async () => {
  const { id } = await hired('DIGITAL', { due: 5, delivery: 4 });
  expect(await see(buyer, id)).toMatchObject({ deliveryDays: 0 });
  await step(buyer, id, 'accept');
  const bytes = random(40_000);
  const { original } = await lockOriginal(artistKeys, id, { name: 'river.png', type: 'image/png', bytes });
  const send = (m: Member) => m.call('POST', `/artworks/${id}/original`, originalForm(original));
  expect((await send(artist)).status, 'before the sketch is approved').toBe(409);
  await toColour(id);
  await step(artist, id, 'preview', file(), 400);
  expect((await send(buyer)).status).toBe(404);
  expect((await send(artist)).status).toBe(201);
  let c = await step(artist, id, 'preview', file());
  expect(c).toMatchObject({ status: 'FINAL_PREVIEW', autoConfirmAt: null, transfer: { status: 'WAITING', artworkId: id }, actions: { uploadPreview: true } });
  expect(c.assets.map((a: { kind: string }) => a.kind), 'nothing unlocked is stored').not.toContain('FINAL');
  expect((await see(buyer, id)).actions.confirm).toBe(false);
  await step(buyer, id, 'confirm', undefined, 409);
  expect((await buyer.call('GET', `/artworks/${id}/original`)).status).toBe(404);

  buyerKeys = newKeys(buyer.id);
  await buyer.call('POST', '/me/keys', await keysBody(buyerKeys, newWrittenKey()));
  const path = `/transfers/${c.transfer.id}`;
  expect((await artist.call('GET', `/originals/${original.id}/transfer?username=${buyer.username}`)).body.id).toBe(c.transfer.id);
  let t = (await artist.call('GET', path)).body;
  expect(t).toMatchObject({ artwork: { id, title: 'Commission test' }, order: { id }, problem: null });
  const fileKey = await fileKeyOf(await artworkKeyFor(artistKeys, original), original);
  const given = await artist.call('POST', `${path}/offer`, await handOver(artistKeys, facts(t), fileKey, { id: buyer.id, publicX: t.toKeys.publicX }));
  expect(given.status, JSON.stringify(given.body)).toBe(200);
  expect((await send(artist)).status, 'swapping what was handed over').toBe(409);
  expect((await see(artist, id)).actions.uploadPreview).toBe(false);
  t = (await buyer.call('GET', path)).body;
  const opened = await openOffer(buyerKeys, facts(t), t.offer, (await buyer.call('POST', `${path}/file`)).body);
  expect(opened.bytes).toEqual(bytes);
  expect((await buyer.call('POST', `${path}/accept`, (await takeOver(buyerKeys, facts(t), t.offer, opened.fileKey)).accept)).status).toBe(200);
  c = await see(buyer, id);
  expect(c).toMatchObject({ transfer: { status: 'ACCEPTED' }, actions: { confirm: true } });
  expect(c.autoConfirmAt).not.toBeNull();
  await step(buyer, id, 'confirm');

  const mine = (await buyer.call('GET', `/artworks/${id}/original`)).body;
  const key = await artworkKeyFor(buyerKeys, mine);
  const locked = await buyer.call('POST', `/originals/${mine.id}/file`, { proof: b64(await proofOf(key, mine.id)) });
  expect((await openOriginal(await fileKeyOf(key, mine), mine, locked.body)).bytes).toEqual(bytes);
  expect((await artist.call('GET', `/artworks/${id}/original`)).status, 'the artist gave it away').toBe(404);
  expect((await buyer.call('GET', `/receipts/transfer/${c.transfer.id}`)).body.lines[0].text).toBe('Commission test');
  expect(JSON.stringify((await buyer.call('GET', '/receipts?limit=50')).body)).toContain('Ownership of “Commission test”');
});

test.runIf(on)('the artist cancels after handing the original over: it goes back to them', { timeout: 60_000 }, async () => {
  const { id } = await hired('DIGITAL', { due: 4 });
  await step(buyer, id, 'accept');
  await toColour(id);
  const bytes = random(50_000);
  const { original } = await lockOriginal(artistKeys, id, { name: 'river.png', type: 'image/png', bytes });
  await artist.call('POST', `/artworks/${id}/original`, originalForm(original));
  const path = `/transfers/${(await step(artist, id, 'preview', file())).transfer.id}`;
  let t = (await artist.call('GET', path)).body;
  await artist.call('POST', `${path}/offer`, await handOver(artistKeys, facts(t), await fileKeyOf(await artworkKeyFor(artistKeys, original), original), { id: buyer.id, publicX: t.toKeys.publicX }));
  t = (await buyer.call('GET', path)).body;
  const opened = await openOffer(buyerKeys, facts(t), t.offer, (await buyer.call('POST', `${path}/file`)).body);
  expect((await buyer.call('POST', `${path}/accept`, (await takeOver(buyerKeys, facts(t), t.offer, opened.fileKey)).accept)).status).toBe(200);

  const c = await step(artist, id, 'cancel', { reason: 'I sold it twice' });
  expect(c).toMatchObject({ status: 'CANCELLED', transfer: { status: 'RETURNED' } });
  expect(c.refundCents, 'everything goes back').toBe(c.paidCents + (c.buyerFeeCents ?? 0));
  expect((await buyer.call('GET', `/artworks/${id}/original`)).status, 'the buyer lost it').toBe(404);
  const mine = (await artist.call('GET', `/artworks/${id}/original`)).body;
  const key = await artworkKeyFor(artistKeys, mine);
  const locked = await artist.call('POST', `/originals/${mine.id}/file`, { proof: b64(await proofOf(key, mine.id)) });
  expect((await openOriginal(await fileKeyOf(key, mine), mine, locked.body)).bytes, 'the artist’s old key opens it again').toEqual(bytes);
});

test.runIf(on)('more time, running out of it, and the money back', { timeout: 60_000 }, async () => {
  const before = await experience();
  const { id } = await hired('DIGITAL', { due: 4 });
  await step(artist, id, 'more-time', { days: 2, reason: 'Not paid yet' }, 409);
  await step(buyer, id, 'accept');
  await step(artist, id, 'more-time', { days: 2 }, 400);
  let c = await step(artist, id, 'more-time', { days: 2, reason: 'The paper came late' });
  expect(c).toMatchObject({ actions: { askForTime: false }, extensions: [{ status: 'ASKED', days: 2 }] });
  await step(artist, id, 'more-time/answer', { grant: true }, 409);
  await step(buyer, id, 'more-time', { days: 2 }, 409);
  c = await step(buyer, id, 'more-time/answer', { grant: true });
  expect(c.workDueDate.slice(0, 10)).toBe(day(6));

  // Refused when it is already late: over at once
  await step(artist, id, 'more-time', { days: 2, reason: 'Still not done' });
  sql(`update commissions set work_due_date = current_date - 2 where id = '${id}'`);
  tick();
  expect((await see(buyer, id)).incompleteAt, 'waits for the answer').toBeNull();
  c = await step(buyer, id, 'more-time/answer', { grant: false });
  expect(c).toMatchObject({ incompleteAt: expect.any(String), caseUntil: expect.any(String), actions: { giveTime: true } });
  expect((await see(artist, id)).actions).toMatchObject({ uploadSketch: false, dispute: true, askForTime: false });
  await step(artist, id, 'sketch', file(), 409);

  // The buyer changes their mind, and it runs out again
  c = await step(buyer, id, 'more-time', { days: 3 });
  expect([c.incompleteAt, c.workDueDate.slice(0, 10)]).toEqual([null, day(3)]);
  sql(`update commissions set work_due_date = current_date - 1 where id = '${id}'`);
  tick();
  expect((await see(buyer, id)).incompleteAt).not.toBeNull();
  sql(`update commissions set incomplete_at = now() - interval '4 days' where id = '${id}'`);
  tick();
  c = await see(buyer, id);
  expect(c).toMatchObject({ status: 'CANCELLED', cancelReason: 'Not finished in time' });
  expect(c.refundCents).toBe(c.paidCents + c.buyerFeeCents);
  expect((await experience()).points).toBe(Math.max(0, before.points - 50));
});

test.runIf(on)('a case stops the refund', { timeout: 60_000 }, async () => {
  const { id } = await hired('HARD_COPY', { due: 9, delivery: 2 });
  await step(buyer, id, 'accept', { shipping });
  sql(`update commissions set work_due_date = current_date - 1 where id = '${id}'`);
  tick();
  expect((await artist.call('POST', '/disputes', { commissionId: id, kind: 'OTHER', reason: 'The buyer changed the size after I started.' })).status).toBe(201);
  sql(`update commissions set incomplete_at = now() - interval '4 days' where id = '${id}'`);
  tick();
  expect((await see(buyer, id)).status).toBe('DISPUTED');
});

test.runIf(on)('an app from before still works as it did', { timeout: 60_000 }, async () => {
  const { id } = await hired(undefined, { due: 4 });
  await step(buyer, id, 'accept');
  await toColour(id);
  let c = await step(artist, id, 'preview', file());
  expect(c).toMatchObject({ form: null, status: 'FINAL_PREVIEW', transfer: null, autoConfirmAt: expect.any(String) });
  expect(c.stages[5].state).toBe('current');
  c = await step(buyer, id, 'confirm');
  const final = c.assets.find((a: { kind: string }) => a.kind === 'FINAL');
  expect((await buyer.call('GET', final.url.replace('/api', ''))).status).toBe(200);
});
