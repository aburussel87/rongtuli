'use client';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Busy, ErrorBox } from '@/components/ui';
import { post } from '@/lib/api';
import { lockBackup, newKeys, signKeys, type AccountKeys } from '@/lib/vault/account-keys';
import { b64 } from '@/lib/vault/bytes';
import { newWrittenKey, writeKey } from '@/lib/vault/written-key';
import { saveKeys } from './device-store';
import { RECOVERY_FILE } from './words';
import { WrittenKeyCard } from './written-key-card';

/** Makes a member's account keys on this device. `code`: they replace older ones. */
export function SetupKeys({ userId, code, onReady }: { userId: string; code?: string; onReady: (keys: AccountKeys) => void }) {
  const [made, setMade] = useState<{ keys: AccountKeys; recovery: string; body: object } | null>(null);
  const make = useMutation({
    mutationFn: async () => {
      const [keys, recovery] = [newKeys(userId), newWrittenKey()];
      const backup = await lockBackup(keys, recovery);
      const body = { publicX: b64(keys.publicX), publicEd: b64(keys.publicEd), backup: b64(backup), signature: await signKeys(keys, backup) };
      return { keys, recovery: await writeKey('TR', recovery), body };
    },
    onSuccess: setMade,
  });
  const keep = useMutation({
    mutationFn: async () => {
      if (!made) return;
      // On this device first: once the API has them they have to be somewhere.
      await saveKeys(made.keys);
      await post(code ? '/me/keys/replace' : '/me/keys', { ...made.body, ...(code ? { code } : {}) });
      onReady(made.keys);
    },
  });

  if (!made)
    return (
      <>
        <p className="text-sm text-ink-2">
          Digital originals are locked on your device, so nobody else can open them, not even Tulio. For that you get one <b>recovery key</b>. You need it when you use a new phone or browser.
        </p>
        <ErrorBox error={make.error} />
        <button type="button" className="btn btn-primary mt-5 w-full" disabled={make.isPending} onClick={() => make.mutate()}>
          <Busy on={make.isPending}>Make my recovery key</Busy>
        </button>
      </>
    );
  return (
    <>
      <p className="mb-3 text-sm text-ink-2">
        This is your recovery key. <b>We show it once and can’t send it again.</b> Without it, a new device can’t open your originals.
      </p>
      <WrittenKeyCard value={made.recovery} {...RECOVERY_FILE} done={keep.isPending ? 'Saving…' : 'Continue'} onDone={() => !keep.isPending && keep.mutate()} />
      <div className="mt-3">
        <ErrorBox error={keep.error} />
      </div>
    </>
  );
}
