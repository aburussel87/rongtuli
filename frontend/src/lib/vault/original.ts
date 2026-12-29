import { b64, hex, hkdf, random, sha256, unb64, utf8, type Bytes } from './bytes';
import { box, CantOpen, seal, unbox, unseal } from './box';
import { sign, type AccountKeys } from './account-keys';
import { lockFile, openFile } from './locked-file';
import { newWrittenKey, writeKey } from './written-key';

export interface FileFacts {
  name: string;
  type: string;
  size: number;
  sha256: string;
}
/** What the API keeps about an original. None of it opens the file. */
export interface LockedOriginal {
  id: string;
  /** The file key, locked with the artwork key. */
  lock: string;
  about: string;
  /** The artwork key, sealed for the owner's account. */
  envelope: string;
}
export interface NewOriginal extends LockedOriginal {
  proofHash: string;
  signature: string;
  file: Bytes;
}

const lockKey = (artworkKey: Bytes, id: string) => hkdf(artworkKey, utf8(id), 'tulio/1/lock');
const aboutKey = (fileKey: Bytes, id: string) => hkdf(fileKey, utf8(id), 'tulio/1/about');
const forOwner = (id: string, userId: string) => `tulio/1/owner|${id}|${userId}`;

/** Shows the API that we have the artwork key, without telling it the key. */
export const proofOf = (artworkKey: Bytes, id: string) => hkdf(artworkKey, utf8(id), 'tulio/1/proof');
export const sealForOwner = async (artworkKey: Bytes, id: string, owner: Pick<AccountKeys, 'userId' | 'publicX'>) => b64(await seal(owner.publicX, artworkKey, forOwner(id, owner.userId)));

/** Locks the artist's file on this device. `artworkKey` is what they write down. */
export async function lockOriginal(owner: AccountKeys, artworkId: string, file: { name: string; type: string; bytes: Bytes }): Promise<{ artworkKey: string; original: NewOriginal }> {
  const id = crypto.randomUUID();
  const [fileKey, artworkKey] = [random(32), newWrittenKey()];
  const facts: FileFacts = { name: file.name, type: file.type, size: file.bytes.length, sha256: hex(await sha256(file.bytes)) };
  const locked = await lockFile(file.bytes, fileKey, id);
  const about = await box(await aboutKey(fileKey, id), utf8(JSON.stringify(facts)), `tulio/1/about|${id}`);
  const proofHash = hex(await sha256(await proofOf(artworkKey, id)));
  return {
    artworkKey: await writeKey('TA', artworkKey),
    original: {
      id,
      lock: b64(await box(await lockKey(artworkKey, id), fileKey, `tulio/1/lock|${id}`)),
      about: b64(about),
      envelope: await sealForOwner(artworkKey, id, owner),
      proofHash,
      signature: sign(owner, ['tulio/1/create', id, artworkId, owner.userId, hex(await sha256(locked)), proofHash, hex(await sha256(about))]),
      file: locked,
    },
  };
}

/** The artwork key from the owner's own envelope. */
export const artworkKeyFor = (owner: AccountKeys, o: Pick<LockedOriginal, 'id' | 'envelope'>) => unseal(owner.x, unb64(o.envelope), forOwner(o.id, owner.userId));
export const fileKeyOf = async (artworkKey: Bytes, o: Pick<LockedOriginal, 'id' | 'lock'>) => unbox(await lockKey(artworkKey, o.id), unb64(o.lock), `tulio/1/lock|${o.id}`);

export async function factsOf(fileKey: Bytes, o: Pick<LockedOriginal, 'id' | 'about'>): Promise<FileFacts> {
  return JSON.parse(new TextDecoder().decode(await unbox(await aboutKey(fileKey, o.id), unb64(o.about), `tulio/1/about|${o.id}`))) as FileFacts;
}

/** Opens the locked file and checks that it is the one the owner locked. */
export async function openOriginal(fileKey: Bytes, o: Pick<LockedOriginal, 'id' | 'about'>, locked: Bytes): Promise<{ facts: FileFacts; bytes: Bytes }> {
  const facts = await factsOf(fileKey, o);
  const bytes = await openFile(locked, fileKey, o.id);
  if (bytes.length !== facts.size || hex(await sha256(bytes)) !== facts.sha256) throw new CantOpen('This file is not the one that was locked');
  return { facts, bytes };
}
