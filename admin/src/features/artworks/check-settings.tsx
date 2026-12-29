'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { get, put } from '@/lib/api';
import { useToast } from '@/lib/toast';

type Mode = 'AUTO' | 'STAFF' | 'AI';
interface Settings {
  artworkCheck: Mode;
  aiLimitPercent: number;
}

const MODES: { value: Mode; label: string; note: string }[] = [
  { value: 'AUTO', label: 'Automatic', note: 'Every upload is public at once. Nobody checks it.' },
  { value: 'STAFF', label: 'By admin', note: 'Every upload waits here until one of us approves it.' },
  { value: 'AI', label: 'By AI, then admin', note: 'The AI gives a percentage. A low one goes public. A high one, or no answer, comes here.' },
];

/** Who lets uploads through. Work marked as AI-generated never needs a check. */
export function CheckSettings() {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('AUTO');
  const [limit, setLimit] = useState('50');
  const q = useQuery({ queryKey: ['settings'], queryFn: () => get<Settings>('/admin/settings') });
  useEffect(() => {
    if (!open || !q.data) return;
    setMode(q.data.artworkCheck);
    setLimit(String(q.data.aiLimitPercent));
  }, [open, q.data]);
  const percent = Number(limit);
  const valid = Number.isInteger(percent) && percent >= 1 && percent <= 100;
  const save = useMutation({
    mutationFn: () => put('/admin/settings', { artworkCheck: mode, ...(mode === 'AI' ? { aiLimitPercent: percent } : {}) }),
    onSuccess: () => {
      toast('Saved. It counts for uploads from now on.', { tone: 'good' });
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ['settings'] });
    },
  });
  if (!q.data) return null;
  return (
    <>
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
        <p className="min-w-0 flex-1 text-sm">
          <b>New uploads: {MODES.find((m) => m.value === q.data.artworkCheck)!.label.toLowerCase()}.</b>{' '}
          <span className="text-muted">{MODES.find((m) => m.value === q.data.artworkCheck)!.note}</span>
        </p>
        <button className="btn btn-soft btn-sm" onClick={() => setOpen(true)}>
          Change
        </button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="How are new uploads checked?">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div role="radiogroup" aria-label="How new uploads are checked" className="space-y-2">
            {MODES.map((m) => (
              <label key={m.value} className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 transition ${mode === m.value ? 'bg-primary-soft ring-2 ring-primary' : 'ring-1 ring-line hover:bg-surface-2'}`}>
                <input type="radio" name="mode" className="mt-0.5 h-4 w-4 accent-primary" checked={mode === m.value} onChange={() => setMode(m.value)} />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{m.label}</span>
                  <span className="block text-xs text-muted">{m.note}</span>
                </span>
              </label>
            ))}
          </div>
          {mode === 'AI' && (
            <Field label="Send to us from (%)" hint={valid ? '50 means: 50% or more likely AI-generated comes to us.' : 'Enter a whole number from 1 to 100.'}>
              <input className="field" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} />
            </Field>
          )}
          <p className="text-xs text-muted">Work the artist marks as AI-generated gets a label and is never checked. Work you turned down before always comes back to you.</p>
          <ErrorBox error={save.error} />
          <button className="btn btn-primary w-full" disabled={save.isPending || (mode === 'AI' && !valid)}>
            <Busy on={save.isPending}>Save</Busy>
          </button>
        </form>
      </Modal>
    </>
  );
}
