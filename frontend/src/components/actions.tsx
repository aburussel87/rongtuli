'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, post } from '@/lib/api';
import { useMe, useRequireLogin } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import type { Me } from '@/lib/types';
import { Bookmark, Flag, Heart } from './icons';
import { ErrorBox, Modal } from './ui';

export function LikeButton({ id, liked, count, onChange }: { id: string; liked: boolean; count?: number; onChange?: (liked: boolean, count: number) => void }) {
  const requireLogin = useRequireLogin();
  const [state, setState] = useState({ liked, count: count ?? 0 });
  const m = useMutation({
    mutationFn: (on: boolean) => api<{ liked: boolean; likeCount: number }>(`/artworks/${id}/like`, { method: on ? 'POST' : 'DELETE' }),
    onSuccess: (r) => {
      setState({ liked: r.liked, count: r.likeCount });
      onChange?.(r.liked, r.likeCount);
    },
  });
  return (
    <button
      aria-pressed={state.liked}
      aria-label={state.liked ? 'Unlike' : 'Like'}
      onClick={() =>
        requireLogin(() => {
          const next = !state.liked;
          setState((s) => ({ liked: next, count: s.count + (next ? 1 : -1) }));
          onChange?.(next, state.count + (next ? 1 : -1));
          m.mutate(next);
        })
      }
      className={`rounded-full p-1.5 transition hover:bg-surface-2 ${state.liked ? 'text-[#e5426b]' : 'text-ink'}`}
    >
      <Heart filled={state.liked} size={22} />
    </button>
  );
}

export function SaveButton({ id, saved, className = '' }: { id: string; saved: boolean; className?: string }) {
  const requireLogin = useRequireLogin();
  const qc = useQueryClient();
  const toast = useToast();
  const [on, setOn] = useState(saved);
  const m = useMutation({
    mutationFn: (next: boolean) => api(`/artworks/${id}/save`, { method: next ? 'POST' : 'DELETE' }),
    onSuccess: (_r, next) => {
      void qc.invalidateQueries({ queryKey: ['saved'] });
      toast(next ? 'Saved to your collection' : 'Removed from saved', next ? { link: '/saved' } : {});
    },
  });
  return (
    <button
      aria-pressed={on}
      aria-label={on ? 'Remove from saved' : 'Save'}
      onClick={() =>
        requireLogin(() => {
          setOn(!on);
          m.mutate(!on);
        })
      }
      className={`rounded-full p-1.5 transition hover:bg-surface-2 ${on ? 'text-primary' : 'text-ink'} ${className}`}
    >
      <Bookmark filled={on} size={22} />
    </button>
  );
}

export function FollowButton({
  username,
  following,
  className = 'btn btn-soft btn-sm',
  onChange,
}: {
  username: string;
  following: boolean;
  className?: string;
  onChange?: (following: boolean, followers: number) => void;
}) {
  const requireLogin = useRequireLogin();
  const { me } = useMe();
  const qc = useQueryClient();
  const [on, setOn] = useState(following);
  const m = useMutation({
    mutationFn: (next: boolean) =>
      api<{ following: boolean; followers: number }>(`/artists/${username}/follow`, { method: next ? 'POST' : 'DELETE' }),
    onSuccess: (r) => {
      onChange?.(r.following, r.followers);
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['suggestions'] });
    },
    onError: () => setOn((v) => !v),
  });
  if (me?.username === username) return null;
  return (
    <button
      className={className}
      aria-pressed={on}
      disabled={m.isPending}
      onClick={() =>
        requireLogin(() => {
          setOn(!on);
          m.mutate(!on);
        })
      }
    >
      {on ? 'Following' : 'Follow'}
    </button>
  );
}

const REASONS: [string, string][] = [
  ['AI_GENERATED', 'AI-generated art'],
  ['STOLEN_ART', 'Stolen art / not their work'],
  ['HARASSMENT', 'Harassment or hate'],
  ['SPAM', 'Spam or fake engagement'],
  ['MATURE_UNMARKED', 'Mature content not marked'],
  ['ILLEGAL', 'Illegal item or content'],
  ['OTHER', 'Something else'],
];

export function ReportButton({ targetType, targetId, label = 'Report' }: { targetType: 'ARTWORK' | 'COMMENT' | 'USER' | 'MESSAGE'; targetId: string; label?: string }) {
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
              Send report
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/**
 * Terms: buying, selling and commissioning need you to be 18+. Asked once, at the moment it's
 * needed, instead of at sign-up.
 */
export function useAdultGate() {
  const { me } = useMe();
  const qc = useQueryClient();
  const [pending, setPending] = useState<null | (() => void)>(null);
  const m = useMutation({
    mutationFn: () => post<Me>('/auth/confirm-adult', { confirm: true }),
    onSuccess: (user) => {
      qc.setQueryData(['me'], (old: Me | null) => (old ? { ...old, adultConfirmed: user.adultConfirmed } : old));
      const next = pending;
      setPending(null);
      next?.();
    },
  });
  const gate = (action: () => void) => {
    if (me?.adultConfirmed) action();
    else setPending(() => action);
  };
  const dialog = (
    <Modal open={pending !== null} onClose={() => setPending(null)} title="Are you 18 or older?">
      <p className="text-sm text-ink-2">
        Buying, selling and commissioning on Rongtuli are for people aged 18 and over. We only ask once.
      </p>
      <ErrorBox error={m.error} />
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button className="btn btn-ghost" onClick={() => setPending(null)}>
          I'm under 18
        </button>
        <button className="btn btn-primary" disabled={m.isPending} onClick={() => m.mutate()}>
          Yes, I'm 18 or older
        </button>
      </div>
    </Modal>
  );
  return { gate, dialog };
}
