'use client';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Eye, KeyIcon, Lock, Reply } from '@/components/icons';
import { PaintSteps } from '@/components/paint-steps';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { sendOriginal } from '@/features/keys/send-original';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { artworkKeyFile } from '@/features/keys/words';
import { WrittenKeyCard } from '@/features/keys/written-key-card';
import { LearnLink } from '@/features/learn/learn-link';
import { LOCKED_SIZE, pictureToSend } from '@/features/upload/shrink-picture';
import type { CommissionDetail } from '@/lib/types';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { ImageField } from './image-field';
import type { CommissionState } from './use-commission';

const STEPS = [
  { Icon: Lock, title: 'Your file is locked on your device', text: 'We store it locked. Nobody can open it without the key, not even Tulio.' },
  { Icon: Eye, title: 'The buyer sees a small copy', text: `At most ${LOCKED_SIZE} px, with a watermark all over it.` },
  { Icon: KeyIcon, title: 'You get its key', text: 'We show it once. Write it down.' },
  { Icon: Reply, title: 'Then you transfer the ownership', text: 'The buyer already paid. When they accept and confirm, you get your money.' },
];

/** The artist hands in digital work: the original stays locked, the buyer gets a small copy to look at. */
export function HandInDialog({ c, commission: { act, setModal } }: { c: CommissionDetail; commission: CommissionState }) {
  const { withKeys, dialog } = useKeyGate();
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState('');
  /** Of the original that is stored now. Shown even when the small copy then fails. */
  const [written, setWritten] = useState<{ key: string; file: File } | null>(null);
  const send = useMutation({
    mutationFn: async ({ keys, file }: { keys: AccountKeys; file: File }) => {
      if (written?.file !== file) setWritten({ key: await sendOriginal(c.id, keys, file, setStep), file });
      setStep('Sending the small copy…');
      const copy = await pictureToSend(file, false, LOCKED_SIZE);
      // It carries no toast of its own: the key comes first.
      await act.mutateAsync({ path: 'preview', file: copy.blob, done: 'Handed in. Now write down its key.', stay: true });
    },
  });
  const close = () => setModal(null);
  if (send.isSuccess && written)
    return (
      <Modal open onClose={close} title="The key to your original">
        <p className="mb-3 text-sm text-ink-2">
          Tulio keeps only a fingerprint of it, so <b>we can’t send it again</b>. It stops working when you transfer the ownership to the buyer.
        </p>
        <WrittenKeyCard value={written.key} {...artworkKeyFile(c.title)} done="Continue" onDone={close} />
      </Modal>
    );
  return (
    <>
      <Modal open onClose={send.isPending ? () => undefined : close} title="Hand in the finished piece" wide>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <PaintSteps steps={STEPS} />
          <div className="space-y-4">
            <ImageField label="The full-size original" file={file} onPick={setFile} disabled={send.isPending} />
            <p className="text-xs text-muted">
              The buyer gets exactly this file, so don’t choose a compressed copy. <LearnLink about="ownership" />
            </p>
            <ErrorBox error={send.error} />
            <button className="btn btn-primary w-full" disabled={!file || send.isPending} onClick={() => file && void withKeys((keys) => send.mutate({ keys, file }))}>
              <Busy on={send.isPending} label={step}>
                Lock it and hand it in
              </Busy>
            </button>
          </div>
        </div>
      </Modal>
      {dialog}
    </>
  );
}
