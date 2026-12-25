'use client';
import { Busy, ErrorBox, Modal } from '@/components/ui';

/** Confirming releases the held money for good, so it is asked once more. */
export function ConfirmDialog({ open, onClose, onConfirm, busy, error, extra }: { open: boolean; onClose: () => void; onConfirm: () => void; busy: boolean; error?: unknown; extra?: string }) {
  return (
    <Modal open={open} onClose={onClose} title="Is everything as agreed?">
      <p className="text-sm text-ink-2">
        Confirming releases your payment to the artist. After that you can’t open a case or get a refund through Tulio. {extra}
      </p>
      <div className="mt-4 empty:hidden">
        <ErrorBox error={error} />
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Not yet
        </button>
        <button type="button" className="btn btn-good" disabled={busy} onClick={onConfirm}>
          <Busy on={busy}>Confirm and release payment</Busy>
        </button>
      </div>
    </Modal>
  );
}
