'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Avatar, Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { AskArtworkKey } from '@/features/keys/ask-artwork-key';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { NeedsArtworkKey, unlockOriginal } from '@/features/keys/use-original';
import { api, get, qs } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail, Person } from '@/lib/types';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { sealForViewer } from '@/lib/vault/transfer';

type Viewers = { viewers: (Person & { since: string; shareAgain: boolean })[] };

/** Owner: who may look at the original, without owning it. */
export function ShareOriginal({ art, onClose }: { art: ArtworkDetail; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { withKeys, dialog } = useKeyGate();
  const [name, setName] = useState('');
  const [keys, setKeys] = useState<AccountKeys | null>(null);
  const [asking, setAsking] = useState(false);
  const key = ['original', art.id, 'viewers'];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { id } = await get<{ id: string }>(`/artworks/${art.id}/original`);
      return { id, ...(await get<Viewers>(`/originals/${id}/viewers`)) };
    },
  });
  const show = (r: Viewers) => q.data && qc.setQueryData(key, { ...q.data, ...r });
  const add = useMutation({
    mutationFn: async ({ mine, typed }: { mine: AccountKeys; typed?: string }) => {
      const path = `/originals/${q.data!.id}/viewers`;
      const to = await get<{ member: Person; publicX: string }>(`${path}/keys${qs({ username: name })}`);
      const { fileKey, o } = await unlockOriginal(art.id, mine, typed);
      return api<Viewers>(path, { method: 'PUT', body: { userId: to.member.id, toX: to.publicX, sealed: await sealForViewer(fileKey, o.id, { id: to.member.id, publicX: to.publicX }) } });
    },
    onSuccess: (r) => {
      show(r);
      setName('');
      setAsking(false);
      toast('Shared. They can look at it, but they don’t own it.', { tone: 'good' });
    },
    onError: (e) => setAsking(e instanceof NeedsArtworkKey),
  });
  const stop = useMutation({ mutationFn: (userId: string) => api<Viewers>(`/originals/${q.data!.id}/viewers/${userId}`, { method: 'DELETE' }), onSuccess: show, onError: (e) => toast(e.message, { tone: 'bad' }) });
  const start = (mine: AccountKeys, typed?: string) => {
    setKeys(mine);
    add.mutate({ mine, typed });
  };
  return (
    <>
      <Modal open={!asking} onClose={onClose} title="Share the original">
        <p className="text-sm text-ink-2">They can look at the full-size original on their device. They don’t own it and can’t pass it on through Tulio.</p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void withKeys((mine) => start(mine));
          }}
        >
          <Field label="Username" htmlFor="share-with">
            <div className="flex gap-2">
              <input id="share-with" className="field min-w-0 flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="@username" autoCapitalize="none" autoComplete="off" spellCheck={false} />
              <button className="btn btn-primary" disabled={!name.trim() || !q.data || add.isPending}>
                <Busy on={add.isPending}>Share</Busy>
              </button>
            </div>
          </Field>
          <ErrorBox error={add.error?.message ? add.error : null} />
        </form>
        <ErrorBox error={q.error} />
        {q.isLoading && <Skeleton of="lines" />}
        <ul className="mt-4 divide-y divide-line">
          {q.data?.viewers.map((v) => (
            <li key={v.id} className="flex items-center gap-3 py-2.5">
              <Avatar name={v.displayName} username={v.username} url={v.avatarUrl} size={36} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-semibold">{v.displayName}</p>
                <p className="truncate text-xs text-muted">{v.shareAgain ? 'Has new keys: share it again' : `@${v.username}`}</p>
              </div>
              <button className="btn btn-ghost btn-sm text-bad" disabled={stop.isPending} onClick={() => stop.mutate(v.id)}>
                Stop
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-2xl bg-warn-soft px-4 py-3 text-xs text-warn">Stopping means we no longer give them the file. If they saved a copy while they could see it, nobody can take that back.</p>
      </Modal>
      <AskArtworkKey open={asking} onClose={() => setAsking(false)} busy={add.isPending} error={add.error} action="Share the original" onKey={(typed) => keys && start(keys, typed)} />
      {dialog}
    </>
  );
}
