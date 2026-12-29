'use client';
import { useMutation } from '@tanstack/react-query';
import { api, blobOf, get } from '@/lib/api';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { b64, type Bytes } from '@/lib/vault/bytes';
import { artworkKeyFor, fileKeyOf, openOriginal, proofOf, sealForOwner, type FileFacts } from '@/lib/vault/original';
import { readKey, writeKey } from '@/lib/vault/written-key';

interface StoredOriginal {
  id: string;
  lock: string;
  about: string;
  /** Null: sealed for account keys that were replaced since. */
  envelope: string | null;
  size: number;
}
export interface OpenOriginal {
  facts: FileFacts;
  file: Blob;
  /** The artwork key, to write down again. */
  written: string;
}
/** The account keys here don't open it: the member has to type the artwork key once. */
export class NeedsArtworkKey extends Error {}

/** The keys to an original I own. `typed`: the artwork key, when the account keys are newer than the original. */
export async function unlockOriginal(artworkId: string, keys: AccountKeys, typed?: string) {
  const o = await get<StoredOriginal>(`/artworks/${artworkId}/original`);
  let key: Bytes;
  if (typed) {
    const read = await readKey('TA', typed);
    if (!read) throw new NeedsArtworkKey('That isn’t an artwork key. Check every letter: it starts with TA and has 9 groups of 4.');
    key = read;
  } else if (o.envelope) key = await artworkKeyFor(keys, { id: o.id, envelope: o.envelope });
  else throw new NeedsArtworkKey();
  const fileKey = await fileKeyOf(key, o).catch(() => {
    throw new NeedsArtworkKey('This is not the key of this artwork.');
  });
  const proof = b64(await proofOf(key, o.id));
  // From now on the new account keys open it by themselves.
  if (!o.envelope) await api(`/originals/${o.id}/envelope`, { method: 'PUT', body: { proof, envelope: await sealForOwner(key, o.id, keys) } });
  return { o, key, fileKey, proof };
}

/** Gets the locked file and opens it on this device. */
async function open(artworkId: string, keys: AccountKeys, typed?: string): Promise<OpenOriginal> {
  const { o, key, fileKey, proof } = await unlockOriginal(artworkId, keys, typed);
  const locked = new Uint8Array(await (await blobOf(`/originals/${o.id}/file`, { proof })).arrayBuffer());
  const { facts, bytes } = await openOriginal(fileKey, o, locked);
  return { facts, file: new Blob([bytes], { type: facts.type }), written: await writeKey('TA', key) };
}

export function useOriginal(artworkId: string) {
  return useMutation({
    mutationFn: ({ keys, typed }: { keys: AccountKeys; typed?: string }) => open(artworkId, keys, typed),
  });
}
