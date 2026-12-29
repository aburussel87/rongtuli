'use client';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Eye } from '@/components/icons';
import { Busy, Modal } from '@/components/ui';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { blobOf, get } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail, Person } from '@/lib/types';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { openShared } from '@/lib/vault/transfer';

/** For someone the owner lets look at the original. */
export function SharedOriginal({ art }: { art: ArtworkDetail }) {
  const toast = useToast();
  const { withKeys, dialog } = useKeyGate();
  const [url, setUrl] = useState<string | null>(null);
  const look = useMutation({
    mutationFn: async (keys: AccountKeys) => {
      const o = await get<{ id: string; about: string; sealed: string; owner: Person }>(`/artworks/${art.id}/shared-original`);
      const locked = new Uint8Array(await (await blobOf(`/originals/${o.id}/shared-file`, {})).arrayBuffer());
      const { facts, bytes } = await openShared(keys, o, locked);
      return { file: new Blob([bytes], { type: facts.type }), owner: o.owner };
    },
    onError: (e) => toast(e.message, { tone: 'bad' }),
  });
  const file = look.data?.file;
  useEffect(() => {
    if (!file) return setUrl(null);
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl bg-primary-soft/60 p-3">
      <span className="mr-auto flex min-w-0 items-center gap-2 text-sm font-semibold text-ink-2">
        <Eye size={18} className="shrink-0 text-primary" /> The owner lets you see the original.
      </span>
      <button className="btn btn-soft btn-sm" disabled={look.isPending} onClick={() => void withKeys((keys) => look.mutate(keys))}>
        <Busy on={look.isPending}>Look at it</Busy>
      </button>
      <Modal open={!!url} onClose={() => look.reset()} title="The original" wide>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url && <img src={url} alt={art.title} className="mx-auto max-h-[65vh] rounded-2xl object-contain" />}
        <p className="mt-3 text-sm text-ink-2">Shared with you by {look.data?.owner.displayName}. You don’t own it, so please don’t copy it or pass it on.</p>
      </Modal>
      {dialog}
    </div>
  );
}
