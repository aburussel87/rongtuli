'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Avatar, Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { AskArtworkKey } from '@/features/keys/ask-artwork-key';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { NeedsArtworkKey } from '@/features/keys/use-original';
import { get, qs } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { safetyCode } from '@/lib/vault/account-keys';
import type { Transfer } from './types';
import { useHandOver } from './use-transfer';

/** Seller: name the buyer, check who it is, and transfer. The API only finds buyers who paid for this artwork. */
export function HandOver({ artwork, username = '', onClose }: { artwork: { id: string; title: string }; username?: string; onClose: () => void }) {
  const toast = useToast();
  const { withKeys, dialog } = useKeyGate();
  const [name, setName] = useState(username);
  const [keys, setKeys] = useState<AccountKeys | null>(null);
  const [asking, setAsking] = useState(false);
  const find = useMutation({
    mutationFn: async (to: string) => {
      const { id } = await get<{ id: string }>(`/artworks/${artwork.id}/original`);
      return get<Transfer>(`/originals/${id}/transfer${qs({ username: to })}`);
    },
  });
  const t = find.data;
  const code = useQuery({ queryKey: ['safety-code', t?.toKeys?.publicX], queryFn: () => safetyCode(t!.toKeys!.publicX, t!.toKeys!.publicEd), enabled: !!t?.toKeys, staleTime: Infinity });
  const give = useHandOver();
  const start = (mine: AccountKeys, typed?: string) => {
    if (!t) return;
    setKeys(mine);
    give.mutate(
      { keys: mine, id: t.id, typed },
      {
        onSuccess: () => {
          toast(`Handed over. ${t.to?.displayName ?? 'The buyer'} can accept it now.`, { tone: 'good' });
          onClose();
        },
        onError: (e) => setAsking(e instanceof NeedsArtworkKey),
      },
    );
  };
  return (
    <>
      <Modal open={!asking} onClose={onClose} title="Transfer ownership">
        {!t ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              find.mutate(name);
            }}
          >
            <p className="text-sm text-ink-2">
              Who bought “{artwork.title}”? Ownership can only go to someone who has <b>paid for it on Tulio</b>.
            </p>
            <Field label="Buyer’s username" htmlFor="transfer-to">
              <input id="transfer-to" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="@username" autoCapitalize="none" autoComplete="off" spellCheck={false} />
            </Field>
            <ErrorBox error={find.error} />
            <button className="btn btn-primary w-full" disabled={!name.trim() || find.isPending}>
              <Busy on={find.isPending}>Check the payment</Busy>
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-good-soft p-4">
              <Avatar name={t.to?.displayName ?? '?'} username={t.to?.username} url={t.to?.avatarUrl} size={44} />
              <div className="min-w-0">
                <p className="truncate font-bold">{t.to?.displayName}</p>
                <p className="truncate text-sm text-ink-2">
                  @{t.to?.username} · paid, {t.artwork.slug ? 'order' : 'commission'} #{t.order.number}
                </p>
              </div>
            </div>
            {t.toKeys ? (
              <>
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-2">
                  <li>This device locks the original for them. The file is not uploaded again.</li>
                  <li>
                    When they accept, <b>your key stops working</b> and they get a new one.
                  </li>
                  <li>Your payment is released when they confirm. If the sale is refunded, you own it again.</li>
                </ul>
                {code.data && (
                  <p className="rounded-2xl bg-surface-2 px-4 py-3 text-xs text-muted">
                    Their safety code: <span className="font-mono font-bold text-ink-2">{code.data}</span>. To be extra sure it’s really them, ask them to read theirs from Settings.
                  </p>
                )}
                <ErrorBox error={give.error?.message ? give.error : null} />
                <button className="btn btn-primary w-full" disabled={give.isPending} onClick={() => void withKeys((mine) => start(mine))}>
                  <Busy on={give.isPending} label="Locking it for them…">
                    Transfer ownership
                  </Busy>
                </button>
              </>
            ) : (
              <p className="text-sm text-ink-2">They haven’t made their keys yet, so there is nothing to lock it for. We asked them to, and tell you as soon as they are ready.</p>
            )}
          </div>
        )}
      </Modal>
      <AskArtworkKey open={asking} onClose={onClose} busy={give.isPending} error={give.error} action="Transfer ownership" onKey={(typed) => keys && start(keys, typed)} />
      {dialog}
    </>
  );
}
