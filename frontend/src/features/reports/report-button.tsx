'use client';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Flag } from '@/components/icons';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { post } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { useToast } from '@/lib/toast';

const REASONS: [string, string][] = [
  ['AI_GENERATED', 'AI-generated, but not labelled'],
  ['STOLEN_ART', 'Stolen art / not their work'],
  ['HARASSMENT', 'Harassment or hate'],
  ['OFF_PLATFORM', 'Asks to deal or pay outside Tulio'],
  ['SPAM', 'Spam or fake engagement'],
  ['MATURE_UNMARKED', 'Mature content not marked'],
  ['ILLEGAL', 'Illegal item or content'],
  ['OTHER', 'Something else'],
];

export function ReportButton({ targetType, targetId, label = 'Report' }: { targetType: 'ARTWORK' | 'COMMENT' | 'USER' | 'MESSAGE' | 'JOB'; targetId: string; label?: string }) {
  const requireLogin = useRequireLogin();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('AI_GENERATED');
  const [details, setDetails] = useState('');
  const m = useMutation({
    mutationFn: () => post('/reports', { targetType, targetId, reason, details: details || undefined }),
    onSuccess: () => {
      setOpen(false);
      setDetails('');
      toast('Thanks. We review reports within 48 hours.', { tone: 'good' });
    },
  });
  return (
    <>
      <button onClick={() => requireLogin(() => setOpen(true))} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-bad">
        <Flag size={14} /> {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Report this">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <fieldset className="space-y-2">
            <legend className="label">What's wrong?</legend>
            {REASONS.map(([value, text]) => (
              <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-surface-2">
                <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="accent-primary" />
                <span className="text-sm">{text}</span>
              </label>
            ))}
          </fieldset>
          <div>
            <label className="label" htmlFor="report-details">
              Details (optional)
            </label>
            <textarea id="report-details" className="field" rows={3} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Links to the original work help with stolen-art reports." />
          </div>
          <ErrorBox error={m.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-danger" disabled={m.isPending}>
              <Busy on={m.isPending}>
                Send report
              </Busy>
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
