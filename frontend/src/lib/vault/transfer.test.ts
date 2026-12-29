import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { keysFrom, newKeys, type AccountKeys } from './account-keys';
import { b64, hex, random, sha256, unb64, utf8, type Bytes } from './bytes';
import { artworkKeyFor, fileKeyOf, lockOriginal, proofOf } from './original';
import { checkHistory, handOver, openOffer, openShared, sealForViewer, takeOver, type Offer, type OwnershipRecord, type TransferFacts } from './transfer';
import { writeKey } from './written-key';

const store = new URL('../../../../crypto/transfers.json', import.meta.url);
const plain = utf8('A painting of the river');
const [artworkId, orderId] = ['0b9d6c1e-7a52-4c55-8f7e-2d3c4b5a6978', '3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d'];
const link = async (r: { statement: string; signature: string | null }) => hex(await sha256(utf8(`${r.statement}\n${r.signature ?? ''}`)));

/** What the API would store, made the way it does. */
async function start(seller: AccountKeys) {
  const { original } = await lockOriginal(seller, artworkId, { name: 'river.txt', type: 'text/plain', bytes: plain });
  const statement = ['tulio/1/create', original.id, artworkId, seller.userId, hex(await sha256(original.file)), original.proofHash, hex(await sha256(unb64(original.about)))].join('\n');
  const none = { acceptStatement: null, acceptSignature: null, acceptEd: null };
  const facts: TransferFacts = { originalId: original.id, artworkId, orderId, records: [{ number: 1, event: 'CREATED', statement, signature: original.signature, signerEd: b64(seller.publicEd), ...none }] };
  return { original, facts, fileKey: await fileKeyOf(await artworkKeyFor(seller, original), original) };
}
async function offerOf(seller: AccountKeys, buyer: AccountKeys, facts: TransferFacts, fileKey: Bytes, about: string): Promise<Offer> {
  const { sealed, signature, toX } = await handOver(seller, facts, fileKey, { id: buyer.userId, publicX: b64(buyer.publicX) });
  const now = await checkHistory(facts);
  const statement = ['tulio/1/transfer', facts.originalId, now.number + 1, now.link, seller.userId, buyer.userId, toX, orderId, now.fileHash, hex(await sha256(unb64(sealed)))].join('\n');
  return { about, sealed, statement, signature, signerEd: b64(seller.publicEd) };
}
const recordOf = async (number: number, offer: Offer, buyer: AccountKeys, accept: { proofHash: string; signature: string }, originalId: string): Promise<OwnershipRecord> => ({
  number, event: 'TRANSFERRED', statement: offer.statement, signature: offer.signature, signerEd: offer.signerEd,
  acceptStatement: ['tulio/1/accept', originalId, number, await link(offer), buyer.userId, accept.proofHash].join('\n'), acceptSignature: accept.signature, acceptEd: b64(buyer.publicEd),
});

/** A sale and an offer to the next buyer, for the other side to open. */
async function make() {
  const [artist, first, second] = [newKeys(crypto.randomUUID()), newKeys(crypto.randomUUID()), newKeys(crypto.randomUUID())];
  const { original, facts, fileKey } = await start(artist);
  const offer = await offerOf(artist, first, facts, fileKey, original.about);
  const { accept } = await takeOver(first, facts, offer, fileKey);
  const after = { ...facts, records: [...facts.records, await recordOf(2, offer, first, accept, facts.originalId)] };
  return {
    buyer: { userId: second.userId, x: b64(second.x), ed: b64(second.ed) },
    ...after,
    offer: await offerOf(first, second, after, fileKey, original.about),
    shared: await sealForViewer(fileKey, facts.originalId, { id: second.userId, publicX: b64(second.publicX) }),
    file: b64(original.file),
  };
}
type Example = Awaited<ReturnType<typeof make>>;
async function opens(v: Example) {
  const buyer = keysFrom(v.buyer.userId, unb64(v.buyer.x), unb64(v.buyer.ed));
  expect((await checkHistory(v)).number).toBe(2);
  const opened = await openOffer(buyer, v, v.offer, unb64(v.file));
  expect(opened.bytes).toEqual(plain);
  expect((await openShared(buyer, { id: v.originalId, about: v.offer.about, sealed: v.shared }, unb64(v.file))).facts.name).toBe('river.txt');
  const { artworkKey, accept } = await takeOver(buyer, v, v.offer, opened.fileKey);
  const mine = await artworkKeyFor(buyer, { id: v.originalId, envelope: accept.envelope });
  expect(await writeKey('TA', mine)).toBe(artworkKey);
  expect(hex(await sha256(await proofOf(mine, v.originalId)))).toBe(accept.proofHash);
  expect(await fileKeyOf(mine, { id: v.originalId, lock: accept.lock })).toEqual(opened.fileKey);
  const next = { ...v, records: [...v.records, await recordOf(3, v.offer, buyer, accept, v.originalId)] };
  expect((await checkHistory(next)).owner).toBe(buyer.userId);
}

const read = () => (existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : {}) as { website: Example; app: Example };
test.runIf(process.env.VECTORS === 'write')('makes examples for the app', async () => writeFileSync(store, `${JSON.stringify({ ...read(), website: await make() }, null, 2)}\n`));
test('takes over what the app handed over', () => opens(read().app));
test('takes over what the website handed over', async () => opens(await make()));

test('a history or an offer that was changed is refused', async () => {
  const v = await make();
  const buyer = keysFrom(v.buyer.userId, unb64(v.buyer.x), unb64(v.buyer.ed));
  const file = unb64(v.file);
  const [one, two] = v.records;
  const bad = (records: OwnershipRecord[], offer = v.offer, f: Bytes = file) => expect(openOffer(buyer, { ...v, records }, offer, f)).rejects.toThrow();
  await bad([one]);
  await bad([two]);
  await bad([one, two, two]);
  await bad([one, { ...two, acceptSignature: null }]);
  await bad([one, { ...two, signature: one.signature }]);
  await bad([one, { ...two, signerEd: two.acceptEd }]);
  await bad(v.records, { ...v.offer, sealed: b64(random(93)) });
  await bad(v.records, { ...v.offer, signerEd: b64(buyer.publicEd) });
  await bad(v.records, { ...v.offer, about: b64(random(80)) });
  await bad(v.records, v.offer, file.with(-1, file.at(-1)! ^ 1) as Bytes);
  await expect(openOffer(buyer, { ...v, orderId: artworkId }, v.offer, file)).rejects.toThrow();
  await expect(openOffer(newKeys(buyer.userId), v, v.offer, file)).rejects.toThrow();
});

test('a refund only ever goes back to the seller', async () => {
  const v = await make();
  const { number, link: previous, owner } = await checkHistory(v);
  const artist = v.records[0].statement.split('\n')[3];
  const back = (to: string): OwnershipRecord => ({
    number: number + 1, event: 'RETURNED', statement: ['tulio/1/return', v.originalId, number + 1, previous, owner, to, orderId].join('\n'),
    signature: null, signerEd: null, acceptStatement: null, acceptSignature: null, acceptEd: null,
  });
  expect((await checkHistory({ ...v, records: [...v.records, back(artist)] })).owner).toBe(artist);
  await expect(checkHistory({ ...v, records: [...v.records, back(v.buyer.userId)] })).rejects.toThrow();
});
