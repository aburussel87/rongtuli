import { execSync } from 'node:child_process';
import { expect, test } from 'vitest';
import { newKeys, sign, type AccountKeys } from './account-keys';
import { API, CODE, keysBody, originalForm, picture, signIn, type Member } from './api-help';
import { b64, hex, random, unb64 } from './bytes';
import { artworkKeyFor, fileKeyOf, lockOriginal, openOriginal, proofOf } from './original';
import { checkHistory, handOver, openOffer, openShared, sealForViewer, takeOver, type TransferFacts } from './transfer';
import { newWrittenKey } from './written-key';

/** Buying a locked original and handing it over, against a running test API. See api.test.ts. */
test.runIf(API)('paying, handing over, accepting, and the people who may not', { timeout: 60_000 }, async () => {
  const [seller, buyer, other] = [await signIn('tomas@example.com'), await signIn('lena@example.com'), await signIn('dev@example.com')];
  const own = async (m: Member) => {
    const keys = newKeys(m.id);
    const made = await m.call('POST', '/me/keys', await keysBody(keys, newWrittenKey()));
    expect(made.status, 'needs members without keys').toBe(201);
    return keys;
  };
  const sellerKeys = await own(seller);
  const bytes = random(50_000);
  const listings = [{ type: 'DIGITAL', name: 'Digital original, 1 of 1', priceCents: 500_000 }];
  const publish = async (title: string, sale = true) => {
    const { id, slug } = (await seller.call('POST', '/artworks', { title, category: 'ILLUSTRATION', medium: 'Procreate', madeHow: 'DIGITAL_BY_ME', humanMadeConfirmed: true, listings: sale ? listings : [] })).body;
    const { original } = await lockOriginal(sellerKeys, id, { name: 'full.png', type: 'image/png', bytes });
    await seller.call('POST', `/artworks/${id}/images`, picture());
    expect((await seller.call('POST', `/artworks/${id}/original`, originalForm(original))).status).toBe(201);
    const done = await seller.call('POST', `/artworks/${id}/publish`);
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    if (done.body.status !== 'PUBLISHED') console.log(`${title}: ${done.body.status}, so nobody can buy it. Turn upload checks to AUTO.`);
    return { id, slug, original, listingId: done.body.listings[0]?.id as string, remaining: done.body.listings[0]?.remaining };
  };
  const pay = (m: Member, listingId: string, items = [{ listingId, quantity: 1 }]) => m.call('POST', '/checkout', { items, contactEmail: 'buyer@example.com' });

  const art = await publish('Transfer test');
  expect(art.remaining, 'one owner').toBe(1);
  expect((await seller.call('GET', `/originals/${art.original.id}/transfer?username=${buyer.username}`)).status, 'before paying').toBe(400);

  // Paying: held, and nobody else can buy it
  const quote = (await buyer.call('POST', '/checkout/quote', { items: [{ listingId: art.listingId, quantity: 1 }] })).body;
  expect(quote.items[0].ownership).toBe(true);
  const both = await Promise.all([pay(buyer, art.listingId), pay(other, art.listingId)]);
  expect(both.map((r) => r.status).sort(), 'two at once: one gets it').toEqual([201, expect.any(Number)]);
  expect(both.filter((r) => r.status === 201)).toHaveLength(1);
  const [winner, loser] = both[0].status === 201 ? [buyer, other] : [other, buyer];
  const orderId = both.find((r) => r.status === 201)!.body.orders[0].id;
  let order = (await winner.call('GET', `/orders/${orderId}`)).body;
  expect(order).toMatchObject({ status: 'PAID', canConfirm: false, transfer: { status: 'WAITING', buyerHasKeys: false } });
  expect((await seller.call('POST', `/orders/${orderId}/ship`, { carrier: 'Sundarban', trackingNumber: 'SB-12345' })).status, 'sending it like a parcel').toBe(409);
  expect((await seller.call('POST', `/orders/${orderId}/delivered`)).status).toBe(409);
  expect((await winner.call('POST', `/orders/${orderId}/confirm`)).status).toBe(409);
  expect((await seller.call('POST', `/artworks/${art.id}/original`, originalForm((await lockOriginal(sellerKeys, art.id, { name: 'a', type: 'b', bytes })).original))).status, 'swapping what was bought').toBe(409);
  expect((await seller.call('DELETE', `/artworks/${art.id}`)).status, 'deleting what was bought').toBe(403);
  expect((await seller.call('POST', `/artworks/${art.id}/images`, picture())).status, 'changing its pictures').toBe(403);

  // Handing over
  const path = `/transfers/${order.transfer.id}`;
  expect((await seller.call('GET', `/originals/${art.original.id}/transfer?username=${loser.username}`)).status, 'to someone who did not pay').toBe(400);
  expect((await loser.call('GET', path)).status).toBe(404);
  let t = (await seller.call('GET', `/originals/${art.original.id}/transfer?username=@${winner.username.toUpperCase()}`)).body;
  expect(t).toMatchObject({ status: 'WAITING', toKeys: null, offer: null });
  const winnerKeys = await own(winner);
  t = (await seller.call('GET', path)).body;
  const facts = (x: typeof t): TransferFacts => ({ originalId: x.originalId, artworkId: x.artwork.id, orderId: x.order.id, records: x.records });
  const fileKey = await fileKeyOf(await artworkKeyFor(sellerKeys, art.original), art.original);
  const to = { id: winner.id, publicX: t.toKeys.publicX };
  const offer = await handOver(sellerKeys, facts(t), fileKey, to);
  expect((await seller.call('POST', `${path}/offer`, { ...offer, sealed: b64(random(93)) })).status, 'another envelope than the signed one').toBe(400);
  expect((await seller.call('POST', `${path}/offer`, { ...offer, signature: sign(newKeys(seller.id), ['x']) })).status, 'signed by someone else').toBe(400);
  expect((await seller.call('POST', `${path}/offer`, { ...(await handOver(sellerKeys, facts(t), fileKey, { id: winner.id, publicX: b64(sellerKeys.publicX) })) })).status, 'sealed for other keys').toBe(409);
  expect((await winner.call('POST', `${path}/offer`, offer)).status, 'the buyer taking it').toBe(404);
  expect((await winner.call('POST', `${path}/file`)).status, 'the file before it was handed over').toBe(409);
  const offered = await seller.call('POST', `${path}/offer`, offer);
  expect(offered.status, JSON.stringify(offered.body)).toBe(200);
  expect(offered.body.offer, 'the seller sees no offer').toBeNull();
  expect((await seller.call('POST', `${path}/offer`, offer)).status, 'twice').toBe(409);

  // Accepting
  t = (await winner.call('GET', path)).body;
  for (const m of [loser, seller]) expect((await m.call('POST', `${path}/file`)).status, 'the file for somebody else').toBe(404);
  const opened = await openOffer(winnerKeys, facts(t), t.offer, (await winner.call('POST', `${path}/file`)).body);
  expect(opened.bytes).toEqual(bytes);
  expect((await winner.call('GET', `/artworks/${art.id}/original`)).status, 'not the owner yet').toBe(404);
  const { artworkKey, accept } = await takeOver(winnerKeys, facts(t), t.offer, opened.fileKey);
  expect(artworkKey).toMatch(/^TA-/);
  expect((await winner.call('POST', `${path}/accept`, { ...accept, proofHash: hex(random(32)) })).status, 'another key than the signed one').toBe(400);
  expect((await winner.call('POST', `${path}/accept`, { ...accept, proofHash: art.original.proofHash })).status, 'keeping the seller’s key').toBe(400);
  expect((await loser.call('POST', `${path}/accept`, accept)).status).toBe(404);
  const twice = await Promise.all([winner.call('POST', `${path}/accept`, accept), winner.call('POST', `${path}/accept`, accept)]);
  expect(twice.map((r) => r.status).sort(), JSON.stringify(twice.map((r) => r.body.message))).toEqual([200, 409]);

  // The new owner opens it with the new key, the old owner no longer does
  const mine = (await winner.call('GET', `/artworks/${art.id}/original`)).body;
  const key = await artworkKeyFor(winnerKeys, mine);
  const locked = await winner.call('POST', `/originals/${mine.id}/file`, { proof: b64(await proofOf(key, mine.id)) });
  expect((await openOriginal(await fileKeyOf(key, mine), mine, locked.body)).bytes).toEqual(bytes);
  const oldProof = b64(await proofOf(await artworkKeyFor(sellerKeys, art.original), mine.id));
  expect((await seller.call('POST', `/originals/${mine.id}/file`, { proof: oldProof })).status, 'the seller afterwards').toBe(404);
  expect((await winner.call('POST', `/originals/${mine.id}/file`, { proof: oldProof })).status, 'the old key').toBe(403);
  expect((await seller.call('GET', `/artworks/${art.id}/original`)).status).toBe(404);
  const history = await checkHistory(facts((await seller.call('GET', path)).body));
  expect(history).toMatchObject({ owner: winner.id, number: 2 });
  expect((await winner.call('GET', `/artworks/${art.id}/ownership`)).body.records).toHaveLength(2);
  expect((await loser.call('GET', `/artworks/${art.id}/ownership`)).status, 'names are not for everybody').toBe(404);
  expect((await loser.call('GET', `/artworks/${art.id}`)).body.original).toMatchObject({ sold: true, isMine: false });
  await seller.call('POST', `/artworks/${art.id}/unpublish`);
  expect((await winner.call('GET', `/artworks/${art.id}`)).status, 'the owner after it went offline').toBe(200);
  expect((await loser.call('GET', `/artworks/${art.id}`)).status).toBe(404);

  // Looking without owning
  const view = `/originals/${mine.id}/viewers`;
  expect((await seller.call('GET', view)).status, 'the seller managing viewers').toBe(404);
  expect((await winner.call('GET', `${view}/keys?username=${loser.username}`)).status, 'someone without keys').toBe(400);
  const loserKeys = await own(loser);
  const found = (await winner.call('GET', `${view}/keys?username=${loser.username}`)).body;
  const share = { userId: found.member.id, toX: found.publicX, sealed: await sealForViewer(opened.fileKey, mine.id, { id: found.member.id, publicX: found.publicX }) };
  expect((await loser.call('PUT', view, share)).status, 'letting oneself in').toBe(404);
  expect((await winner.call('PUT', view, share)).body.viewers).toHaveLength(1);
  const shared = (await loser.call('GET', `/artworks/${art.id}/shared-original`)).body;
  expect((await openShared(loserKeys, shared, (await loser.call('POST', `/originals/${mine.id}/shared-file`)).body)).bytes).toEqual(bytes);
  expect((await loser.call('GET', `/artworks/${art.id}/original`)).status, 'a viewer is not an owner').toBe(404);
  expect((await loser.call('PUT', view, share)).status).toBe(404);
  await winner.call('DELETE', `${view}/${loser.id}`);
  expect((await loser.call('POST', `/originals/${mine.id}/shared-file`)).status, 'after it was taken back').toBe(404);

  // The payment is released once the buyer agrees
  order = (await winner.call('GET', `/orders/${orderId}`)).body;
  expect(order).toMatchObject({ status: 'DELIVERED', canConfirm: true, transfer: { status: 'ACCEPTED' } });
  expect((await winner.call('POST', `/orders/${orderId}/confirm`)).body.status).toBe('COMPLETED');

  // Asking in a chat, a price for one person, and a cancelled sale
  const quiet = await publish('Asked for', false);
  expect((await seller.call('POST', `/artworks/${quiet.id}/ownership-request`, {})).status, 'asking oneself').toBe(400);
  expect((await buyer.call('POST', `/artworks/${art.id}/ownership-request`, {})).status, 'something offline').toBe(404);
  const { conversationId } = (await buyer.call('POST', `/artworks/${quiet.id}/ownership-request`, { note: 'For my studio' })).body;
  expect((await buyer.call('POST', `/artworks/${quiet.id}/ownership-request`, {})).body, 'asked once').toEqual({ conversationId });
  const chat = (await seller.call('GET', `/conversations/${conversationId}`)).body.messages;
  const message = chat.at(-1);
  expect(message.body).toContain('For my studio');
  const ask = `/ownership-requests/${message.requestId}`;
  expect((await other.call('GET', ask)).status).toBe(404);
  expect((await buyer.call('PUT', `${ask}/price`, { priceCents: 1_000 })).status, 'the buyer naming the price').toBe(404);
  expect((await buyer.call('DELETE', `/conversations/${conversationId}/messages/${message.id}`)).status, 'unsending an open request').toBe(400);
  await seller.call('PUT', `${ask}/price`, { priceCents: 700_000 });
  const priced = (await buyer.call('GET', ask)).body;
  expect(priced).toMatchObject({ status: 'PRICED', priceCents: 700_000, available: true });
  expect((await other.call('GET', `/artworks/${quiet.id}`)).body.listings, 'the price is private').toEqual([]);
  expect((await pay(other, priced.listingId)).status, 'someone else at that price').toBe(400);
  const paid = await pay(buyer, priced.listingId);
  expect(paid.body.orders?.[0], JSON.stringify(paid.body)).toMatchObject({ status: 'PAID' });
  expect((await buyer.call('GET', ask)).body).toMatchObject({ status: 'PAID', available: false, listingId: null });
  expect((await other.call('POST', `/artworks/${quiet.id}/ownership-request`, {})).status, 'asking for something sold').toBe(409);
  await seller.call('POST', `/orders/${paid.body.orders[0].id}/cancel`, {});
  expect((await buyer.call('GET', `/orders/${paid.body.orders[0].id}`)).body).toMatchObject({ status: 'CANCELLED', transfer: { status: 'CANCELLED' } });
  expect((await seller.call('GET', `/artworks/${quiet.id}/original`)).status, 'the seller still has it').toBe(200);
  expect((await pay(buyer, priced.listingId)).status, 'the old price after cancelling').toBe(400);
  expect((await other.call('POST', `/artworks/${quiet.id}/ownership-request`, {})).status, 'free again').toBe(201);
  expect(unb64(b64(bytes))).toEqual(bytes);
});

/** `VAULT_REFUND`: a command that refunds the order whose id it gets, as staff decide it. Without it that part is left out. */
const REFUND = process.env.VAULT_REFUND;
test.runIf(API)('new keys on the way, an open case, and a refund after accepting', { timeout: 60_000 }, async () => {
  const [seller, buyer] = [await signIn('jin@example.com'), await signIn('mira@example.com')];
  const own = async (m: Member, replace = false) => {
    const keys = newKeys(m.id);
    const body = await keysBody(keys, newWrittenKey());
    if (replace) await m.call('POST', '/me/keys/replace-code');
    const made = await (replace ? m.call('POST', '/me/keys/replace', { ...body, code: CODE }) : m.call('POST', '/me/keys', body));
    expect(made.status, JSON.stringify(made.body)).toBeLessThan(300);
    return keys;
  };
  const [sellerKeys, firstKeys] = [await own(seller), await own(buyer)];
  const bytes = random(9_000);
  const sold = async () => {
    const { id } = (await seller.call('POST', '/artworks', { title: 'Transfer test', category: 'ILLUSTRATION', medium: 'Krita', madeHow: 'DIGITAL_BY_ME', humanMadeConfirmed: true, listings: [{ type: 'DIGITAL', name: 'Digital original, 1 of 1', priceCents: 300_000 }] })).body;
    const { original } = await lockOriginal(sellerKeys, id, { name: 'a.png', type: 'image/png', bytes });
    await seller.call('POST', `/artworks/${id}/images`, picture());
    await seller.call('POST', `/artworks/${id}/original`, originalForm(original));
    const listingId = (await seller.call('POST', `/artworks/${id}/publish`)).body.listings[0].id;
    const paid = await buyer.call('POST', '/checkout', { items: [{ listingId, quantity: 1 }], contactEmail: 'buyer@example.com' });
    expect(paid.status, JSON.stringify(paid.body)).toBe(201);
    const orderId = paid.body.orders[0].id;
    const { transfer } = (await buyer.call('GET', `/orders/${orderId}`)).body;
    return { id, original, listingId, orderId, path: `/transfers/${transfer.id}` };
  };
  const give = async (sale: Awaited<ReturnType<typeof sold>>) => {
    const t = (await seller.call('GET', sale.path)).body;
    const facts = { originalId: t.originalId, artworkId: sale.id, orderId: sale.orderId, records: t.records };
    const fileKey = await fileKeyOf(await artworkKeyFor(sellerKeys, sale.original), sale.original);
    return seller.call('POST', `${sale.path}/offer`, await handOver(sellerKeys, facts, fileKey, { id: buyer.id, publicX: t.toKeys.publicX }));
  };
  const take = async (sale: Awaited<ReturnType<typeof sold>>, keys: AccountKeys) => {
    const t = (await buyer.call('GET', sale.path)).body;
    const facts = { originalId: t.originalId, artworkId: sale.id, orderId: sale.orderId, records: t.records };
    const opened = await openOffer(keys, facts, t.offer, (await buyer.call('POST', `${sale.path}/file`)).body);
    return (await takeOver(keys, facts, t.offer, opened.fileKey)).accept;
  };

  // The buyer lost their keys after it was handed over
  const sale = await sold();
  expect((await give(sale)).status).toBe(200);
  const early = await take(sale, firstKeys);
  const newer = await own(buyer, true);
  expect((await buyer.call('POST', `${sale.path}/accept`, early)).status, 'with keys that were replaced').toBe(409);
  expect((await buyer.call('GET', `/orders/${sale.orderId}`)).body.transfer.sendAgain).toBe(true);
  expect((await give(sale)).status, 'handing it over again').toBe(200);
  const accept = await take(sale, newer);
  expect((await buyer.call('POST', `${sale.path}/accept`, accept)).status).toBe(200);

  // A case stops everything
  const second = await sold();
  await give(second);
  const answer = await take(second, newer);
  expect((await buyer.call('POST', '/disputes', { orderId: second.orderId, kind: 'NOT_AS_AGREED', reason: 'This is another picture than the one on the page.' })).status).toBe(201);
  expect((await buyer.call('POST', `${second.path}/accept`, answer)).status, 'accepting during a case').toBe(409);
  expect((await buyer.call('POST', `${second.path}/file`)).status).toBe(409);

  if (!REFUND) return;
  // Refunded after accepting: the seller's own key works again, the buyer's doesn't
  execSync(`${REFUND} ${sale.orderId}`, { stdio: 'pipe' });
  expect((await buyer.call('GET', `/orders/${sale.orderId}`)).body).toMatchObject({ status: 'REFUNDED', transfer: { status: 'RETURNED' } });
  expect((await buyer.call('GET', `/artworks/${sale.id}/original`)).status).toBe(404);
  const back = (await seller.call('GET', `/artworks/${sale.id}/original`)).body;
  const key = await artworkKeyFor(sellerKeys, back);
  const file = await seller.call('POST', `/originals/${back.id}/file`, { proof: b64(await proofOf(key, back.id)) });
  expect((await openOriginal(await fileKeyOf(key, back), back, file.body)).bytes).toEqual(bytes);
  const t = (await seller.call('GET', sale.path)).body;
  expect(await checkHistory({ originalId: t.originalId, artworkId: sale.id, records: t.records })).toMatchObject({ owner: seller.id, number: 3 });
  expect((await seller.call('GET', `/artworks/${sale.id}`)).body.listings[0], 'on sale again').toMatchObject({ available: true, remaining: 1 });
  execSync(`${REFUND} ${second.orderId}`, { stdio: 'pipe' });
  expect((await buyer.call('GET', `/orders/${second.orderId}`)).body.transfer.status).toBe('CANCELLED');
});
