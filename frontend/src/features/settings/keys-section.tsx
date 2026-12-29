'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Busy, Modal } from '@/components/ui';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { useMyKeys } from '@/features/keys/use-my-keys';
import { RECOVERY_FILE } from '@/features/keys/words';
import { WrittenKeyCard } from '@/features/keys/written-key-card';
import { api } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { lockBackup, safetyCode, signRecovery } from '@/lib/vault/account-keys';
import { b64 } from '@/lib/vault/bytes';
import { newWrittenKey, writeKey } from '@/lib/vault/written-key';
import { SettingsSection } from './settings-section';

const STATE = {
  none: 'You don’t have ownership keys yet. You get them with your first digital artwork, or make them now.',
  locked: 'This device can’t open your digital originals yet. Enter your recovery key once.',
  ready: 'This device can open and sign for your digital originals.',
};
const BUTTON = { none: 'Make my keys', locked: 'Enter my recovery key' };

/** The keys that open a member's digital originals. */
export function KeysSection() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useMyKeys();
  const { withKeys, dialog } = useKeyGate();
  const [fresh, setFresh] = useState<{ written: string; body: object } | null>(null);
  const mine = q.data;
  const code = useQuery({
    queryKey: ['safety-code', mine?.server?.publicX],
    queryFn: () => safetyCode(mine!.server!.publicX, mine!.server!.publicEd),
    enabled: !!mine?.server,
    staleTime: Infinity,
  });
  const sorry = (e: Error) => toast(e.message, { tone: 'bad' });
  const make = useMutation({
    mutationFn: async () => {
      if (mine?.status !== 'ready') return null;
      const [recovery, number] = [newWrittenKey(), mine.server.number + 1];
      const backup = await lockBackup(mine.keys, recovery);
      return { written: await writeKey('TR', recovery), body: { backup: b64(backup), number, signature: await signRecovery(mine.keys, number, backup) } };
    },
    onSuccess: setFresh,
    onError: sorry,
  });
  // The old one keeps working until the new one is written down.
  const use = useMutation({
    mutationFn: () => api('/me/keys/backup', { method: 'PUT', body: fresh!.body }),
    onSuccess: () => {
      setFresh(null);
      toast('Your new recovery key works from now on', { tone: 'good' });
    },
    onError: sorry,
    onSettled: () => qc.invalidateQueries({ queryKey: ['my-keys'] }),
  });
  return (
    <SettingsSection title="Ownership keys" id="keys">
      {mine && (
        <>
          <p className="text-sm text-ink-2">{STATE[mine.status]}</p>
          {code.data && (
            <p className="mt-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
              <span className="font-bold">Your safety code</span>
              <span className="mt-0.5 block break-words font-mono text-ink-2">{code.data}</span>
              <span className="mt-1 block text-xs text-muted">Someone who sends you an original can compare it with the one they see.</span>
            </p>
          )}
          <div className="mt-4">
            {mine.status === 'ready' ? (
              <button className="btn btn-soft btn-sm" disabled={make.isPending} onClick={() => make.mutate()}>
                <Busy on={make.isPending}>Get a new recovery key</Busy>
              </button>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => void withKeys(() => toast('This device is ready', { tone: 'good' }))}>
                {BUTTON[mine.status]}
              </button>
            )}
          </div>
        </>
      )}
      {dialog}
      <Modal open={!!fresh} onClose={() => setFresh(null)} title="Your new recovery key">
        <p className="mb-3 text-sm text-ink-2">The old one works until you press the button below. We show this one once and can’t send it again.</p>
        {fresh && <WrittenKeyCard value={fresh.written} {...RECOVERY_FILE} done={use.isPending ? 'Saving…' : 'Use this one from now on'} onDone={() => !use.isPending && use.mutate()} />}
      </Modal>
    </SettingsSection>
  );
}
