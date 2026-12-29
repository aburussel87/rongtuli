'use client';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Busy, ErrorBox, Field } from '@/components/ui';
import { openBackup, type AccountKeys } from '@/lib/vault/account-keys';
import { unb64 } from '@/lib/vault/bytes';
import { readKey } from '@/lib/vault/written-key';
import { saveKeys } from './device-store';
import type { ServerKeys } from './use-my-keys';

/** The first time on a new device: the recovery key brings the account keys here. */
export function UnlockKeys({ userId, server, onReady, onLost }: { userId: string; server: ServerKeys; onReady: (keys: AccountKeys) => void; onLost: () => void }) {
  const [text, setText] = useState('');
  const unlock = useMutation({
    mutationFn: async () => {
      const recovery = await readKey('TR', text);
      if (!recovery) throw new Error('That isn’t a recovery key. Check every letter: it starts with TR and has 9 groups of 4.');
      const keys = await openBackup(userId, recovery, unb64(server.backup), server.publicX, server.publicEd).catch(() => {
        throw new Error('This recovery key doesn’t belong to your account, or you made a newer one since.');
      });
      await saveKeys(keys);
      return keys;
    },
    onSuccess: onReady,
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        unlock.mutate();
      }}
    >
      <p className="text-sm text-ink-2">This device doesn’t have your keys yet. Enter your recovery key once, and it can open your originals from then on.</p>
      <Field label="Recovery key" htmlFor="recovery-key">
        <textarea id="recovery-key" className="field min-h-20 font-mono uppercase" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="TR-XXXX-XXXX-…" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
      </Field>
      <ErrorBox error={unlock.error} />
      <button className="btn btn-primary w-full" disabled={!text.trim() || unlock.isPending}>
        <Busy on={unlock.isPending}>Open my keys</Busy>
      </button>
      <button type="button" className="link mx-auto block text-sm" onClick={onLost}>
        I lost my recovery key
      </button>
    </form>
  );
}
