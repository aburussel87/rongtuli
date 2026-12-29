'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { blobOf, get, post } from '@/lib/api';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { handOver, openOffer, takeOver } from '@/lib/vault/transfer';
import { unlockOriginal } from '@/features/keys/use-original';
import { factsOfTransfer, type Transfer } from './types';

/** Shows the change everywhere it matters. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of ['order', 'orders', 'commission', 'commissions', 'studio', 'transfer', 'artwork', 'ownership']) void qc.invalidateQueries({ queryKey: [key] });
  };
}

/** Seller: seals the file key for the buyer on this device, and signs it over. */
export function useHandOver() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ keys, id, typed }: { keys: AccountKeys; id: string; typed?: string }) => {
      // Fresh: the buyer's keys may have changed since the dialog opened.
      const t = await get<Transfer>(`/transfers/${id}`);
      if (t.problem) throw new Error(t.problem);
      if (!t.to || !t.toKeys) throw new Error('The buyer hasn’t made their keys yet. We tell you as soon as they have.');
      const { fileKey } = await unlockOriginal(t.artwork.id, keys, typed);
      await post(`/transfers/${id}/offer`, await handOver(keys, factsOfTransfer(t), fileKey, { id: t.to.id, publicX: t.toKeys.publicX }));
    },
    onSuccess: refresh,
  });
}

/** Buyer: gets the locked file, checks the whole history and opens it on this device. Nothing changes yet. */
export function useOpenOffer() {
  return useMutation({
    mutationFn: async ({ keys, id }: { keys: AccountKeys; id: string }) => {
      const t = await get<Transfer>(`/transfers/${id}`);
      if (t.problem) throw new Error(t.problem);
      if (!t.offer) throw new Error('There is nothing to accept here. Reload the page.');
      if (t.sendAgain) throw new Error('You have new keys, so the seller has to hand it over again.');
      const locked = new Uint8Array(await (await blobOf(`/transfers/${id}/file`, {})).arrayBuffer());
      const { fileKey, facts, bytes } = await openOffer(keys, factsOfTransfer(t), t.offer, locked);
      return { t, offer: t.offer, keys, fileKey, facts, file: new Blob([bytes], { type: facts.type }) };
    },
  });
}
export type OpenedOffer = Awaited<ReturnType<ReturnType<typeof useOpenOffer>['mutateAsync']>>;

/** Buyer: makes the new artwork key and becomes the owner. Gives the key to write down. */
export function useAccept() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ t, offer, keys, fileKey }: OpenedOffer) => {
      const { artworkKey, accept } = await takeOver(keys, factsOfTransfer(t), offer, fileKey);
      await post(`/transfers/${t.id}/accept`, accept);
      return artworkKey;
    },
    onSuccess: refresh,
  });
}
