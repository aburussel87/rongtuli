'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { LostKeys } from './lost-keys';
import { SetupKeys } from './setup-keys';
import { UnlockKeys } from './unlock-keys';
import { myKeysQuery, type ServerKeys } from './use-my-keys';
import { NO_LOCKS } from './words';

type Step = { at: 'setup'; code?: string } | { at: 'unlock'; server: ServerKeys } | { at: 'lost' };
const TITLES = { setup: 'Your recovery key', unlock: 'Enter your recovery key', lost: 'Make new keys' };

/** Runs something that needs the member's account keys, after making or unlocking them when needed. */
export function useKeyGate() {
  const { me } = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const [waiting, setWaiting] = useState<{ step: Step; action: (keys: AccountKeys) => void } | null>(null);
  const go = (step: Step) => setWaiting((w) => w && { ...w, step });

  const withKeys = async (action: (keys: AccountKeys) => void) => {
    if (!me) return;
    if (!globalThis.crypto?.subtle) return toast(NO_LOCKS, { tone: 'bad' });
    try {
      const mine = await qc.fetchQuery({ ...myKeysQuery(me.id), staleTime: 0 });
      if (mine.status === 'ready') action(mine.keys);
      else setWaiting({ action, step: mine.status === 'none' ? { at: 'setup' } : { at: 'unlock', server: mine.server } });
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    }
  };
  const ready = (keys: AccountKeys) => {
    void qc.invalidateQueries({ queryKey: ['my-keys'] });
    const next = waiting?.action;
    setWaiting(null);
    next?.(keys);
  };
  const step = waiting?.step;
  const dialog = (
    <Modal open={!!step} onClose={() => setWaiting(null)} title={step ? TITLES[step.at] : ''}>
      {me && step?.at === 'setup' && <SetupKeys userId={me.id} code={step.code} onReady={ready} />}
      {me && step?.at === 'unlock' && <UnlockKeys userId={me.id} server={step.server} onReady={ready} onLost={() => go({ at: 'lost' })} />}
      {me && step?.at === 'lost' && <LostKeys email={me.email} onCode={(code) => go({ at: 'setup', code })} />}
    </Modal>
  );
  return { withKeys, dialog };
}
