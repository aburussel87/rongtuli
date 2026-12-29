import { sign, verify, type AccountKeys } from './account-keys';
import { box, CantOpen, seal, unseal } from './box';
import { b64, hex, hkdf, sha256, unb64, utf8, type Bytes } from './bytes';
import { openOriginal, proofOf, sealForOwner, type FileFacts, type LockedOriginal } from './original';
import { newWrittenKey, writeKey } from './written-key';

/** A new owner, and looking without owning: crypto/PROTOCOL.md. */

export interface OwnershipRecord {
  number: number;
  event: 'CREATED' | 'TRANSFERRED' | 'RETURNED';
  statement: string;
  signature: string | null;
  signerEd: string | null;
  acceptStatement: string | null;
  acceptSignature: string | null;
  acceptEd: string | null;
}
export interface Offer {
  about: string;
  sealed: string;
  statement: string;
  signature: string;
  signerEd: string | null;
}
/** What both devices need to know of a transfer. */
export interface TransferFacts {
  originalId: string;
  artworkId: string;
  orderId: string;
  records: OwnershipRecord[];
}

const wrong = () => new CantOpen('The history of this artwork doesn’t add up. Don’t accept it, and tell us.');
const signed = (ed: string | null, statement: string, signature: string | null) => !!ed && !!signature && verify(unb64(ed), statement.split('\n'), unb64(signature));
const linkOf = async (r: { statement: string; signature: string | null }) => hex(await sha256(utf8(`${r.statement}\n${r.signature ?? ''}`)));
const forBuyer = (id: string, userId: string) => `tulio/1/transfer|${id}|${userId}`;
const forViewer = (id: string, userId: string) => `tulio/1/view|${id}|${userId}`;
const same = (lines: string[], expected: (string | null)[]) => lines.length === expected.length && expected.every((e, i) => e === null || e === lines[i]);

/** Checks every record against the one before it. Gives who owns it now and which file it is about. */
export async function checkHistory({ originalId, artworkId, records }: Pick<TransferFacts, 'originalId' | 'artworkId' | 'records'>) {
  const [first, ...rest] = records;
  const created = first?.statement.split('\n') ?? [];
  if (!same(created, ['tulio/1/create', originalId, artworkId, null, null, null, null]) || !signed(first.signerEd, first.statement, first.signature)) throw wrong();
  const [, , , artist, fileHash, , aboutHash] = created;
  let owner = artist;
  let before: string | null = null;
  let link = await linkOf(first);
  let number = 1;
  for (const r of rest) {
    number++;
    const lines = r.statement.split('\n');
    const [from, to] = [lines[4], lines[5]];
    if (from !== owner) throw wrong();
    if (r.event === 'TRANSFERRED') {
      const accept = ['tulio/1/accept', originalId, String(number), await linkOf(r), to, null];
      if (!same(lines, ['tulio/1/transfer', originalId, String(number), link, null, null, null, null, fileHash, null]) || !signed(r.signerEd, r.statement, r.signature)) throw wrong();
      if (!r.acceptStatement || !same(r.acceptStatement.split('\n'), accept) || !signed(r.acceptEd, r.acceptStatement, r.acceptSignature)) throw wrong();
      before = from;
    } else {
      // Undone by Tulio after a refund: unsigned, and only ever back to the one who sold it.
      if (!same(lines, ['tulio/1/return', originalId, String(number), link, null, null, null]) || to !== before) throw wrong();
      before = null;
    }
    owner = to;
    link = await linkOf(r);
  }
  return { owner, fileHash, aboutHash, number, link };
}

/** On the seller's device: seals the file key for the buyer and signs it over. */
export async function handOver(seller: AccountKeys, t: TransferFacts, fileKey: Bytes, buyer: { id: string; publicX: string }) {
  const now = await checkHistory(t);
  if (now.owner !== seller.userId) throw new CantOpen('You don’t own this artwork any more');
  const sealed = await seal(unb64(buyer.publicX), fileKey, forBuyer(t.originalId, buyer.id));
  const lines = ['tulio/1/transfer', t.originalId, String(now.number + 1), now.link, seller.userId, buyer.id, buyer.publicX, t.orderId, now.fileHash, hex(await sha256(sealed))];
  return { toX: buyer.publicX, sealed: b64(sealed), signature: sign(seller, lines) };
}

/** On the buyer's device: checks the offer, and opens the file it is about. */
export async function openOffer(buyer: AccountKeys, t: TransferFacts, offer: Offer, locked: Bytes): Promise<{ fileKey: Bytes; facts: FileFacts; bytes: Bytes }> {
  const now = await checkHistory(t);
  const sealed = unb64(offer.sealed);
  const expected = ['tulio/1/transfer', t.originalId, String(now.number + 1), now.link, now.owner, buyer.userId, b64(buyer.publicX), t.orderId, now.fileHash, hex(await sha256(sealed))];
  if (!same(offer.statement.split('\n'), expected) || !signed(offer.signerEd, offer.statement, offer.signature)) throw wrong();
  if (hex(await sha256(locked)) !== now.fileHash || hex(await sha256(unb64(offer.about))) !== now.aboutHash) throw new CantOpen('This is not the file the artist locked. Don’t accept it, and tell us.');
  const fileKey = await unseal(buyer.x, sealed, forBuyer(t.originalId, buyer.userId));
  return { fileKey, ...(await openOriginal(fileKey, { id: t.originalId, about: offer.about }, locked)) };
}

/** The new owner's own key. With it the seller's stops working. `artworkKey` is what they write down. */
export async function takeOver(buyer: AccountKeys, t: TransferFacts, offer: Offer, fileKey: Bytes) {
  const [id, artworkKey, now] = [t.originalId, newWrittenKey(), await checkHistory(t)];
  const proofHash = hex(await sha256(await proofOf(artworkKey, id)));
  return {
    artworkKey: await writeKey('TA', artworkKey),
    accept: {
      lock: b64(await box(await hkdf(artworkKey, utf8(id), 'tulio/1/lock'), fileKey, `tulio/1/lock|${id}`)),
      envelope: await sealForOwner(artworkKey, id, buyer),
      proofHash,
      signature: sign(buyer, ['tulio/1/accept', id, String(now.number + 1), await linkOf(offer), buyer.userId, proofHash]),
    },
  };
}

export const sealForViewer = async (fileKey: Bytes, id: string, viewer: { id: string; publicX: string }) => b64(await seal(unb64(viewer.publicX), fileKey, forViewer(id, viewer.id)));
export const openShared = async (viewer: AccountKeys, o: Pick<LockedOriginal, 'id' | 'about'> & { sealed: string }, locked: Bytes) =>
  openOriginal(await unseal(viewer.x, unb64(o.sealed), forViewer(o.id, viewer.userId)), o, locked);
