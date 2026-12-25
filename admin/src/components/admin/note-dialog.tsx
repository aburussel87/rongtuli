'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';

/**
 * Every staff action asks for a short note. It is stored with the action, shown to the member
 * where relevant, and appears in the audit log.
 */
export function NoteDialog({
  open,
  title,
  body,
  confirm,
  danger,
  pending,
  error,
  extra,
  onClose,
  onConfirm,
  minLength = 3,
}: {
  open: boolean;
  title: string;
  body?: ReactNode;
  confirm: string;
  danger?: boolean;
  pending?: boolean;
  error?: unknown;
  extra?: ReactNode;
  onClose: () => void;
  onConfirm: (note: string) => void;
  minLength?: number;
}) {
  const [note, setNote] = useState('');
  useEffect(() => {
    if (open) setNote('');
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(note.trim());
        }}
      >
        {body && <div className="text-sm text-ink-2">{body}</div>}
        {extra}
        <Field label="Note (kept in the audit log)">
          <textarea className="field" rows={3} required minLength={minLength} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={pending}>
            <Busy on={pending}>
              {confirm}
            </Busy>
          </button>
        </div>
      </form>
    </Modal>
  );
}
