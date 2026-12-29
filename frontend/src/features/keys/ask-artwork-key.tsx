'use client';
import { useState } from 'react';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';

/** The account keys are newer than the original, so its own key is needed once. */
export function AskArtworkKey({ open, onClose, busy, error, action, onKey }: { open: boolean; onClose: () => void; busy: boolean; error: Error | null; action: string; onKey: (typed: string) => void }) {
  const [typed, setTyped] = useState('');
  return (
    <Modal open={open} onClose={onClose} title="Enter the artwork key">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onKey(typed);
        }}
      >
        <p className="text-sm text-ink-2">You have new account keys, so this original needs its own key once. After that this device opens it by itself.</p>
        <Field label="Artwork key" htmlFor="artwork-key">
          <textarea id="artwork-key" className="field min-h-20 font-mono uppercase" rows={2} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="TA-XXXX-XXXX-…" autoComplete="off" spellCheck={false} />
        </Field>
        <ErrorBox error={error?.message ? error : null} />
        <button className="btn btn-primary w-full" disabled={!typed.trim() || busy}>
          <Busy on={busy}>{action}</Busy>
        </button>
      </form>
    </Modal>
  );
}
