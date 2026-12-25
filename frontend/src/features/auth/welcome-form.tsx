'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ErrorBox, Spinner } from '@/components/ui';
import { post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import type { Me } from '@/lib/types';
import { safeNext } from './safe-next';

/** First step after joining: choose the name and username people will see. */
export function WelcomeForm() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const next = safeNext(params.get('next'));
  const { me, loading } = useMe();
  const [form, setForm] = useState<{ displayName: string; username: string } | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!me) router.replace(`/login?next=${encodeURIComponent(`/welcome?next=${next}`)}`);
    else if (!me.canChangeUsername) router.replace(next);
    else if (!form) setForm({ displayName: me.displayName, username: me.username });
  }, [loading, me, form, next, router]);

  const save = useMutation({
    mutationFn: () => post<Me>('/auth/finish-signup', form),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['me'] });
      router.replace(next === '/' ? '/explore' : next);
    },
  });

  if (!form) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="animate-[rise_0.35s_ease-out]">
      <span className="mb-4 inline-flex h-12 w-12 animate-[pop_0.45s_ease-out] items-center justify-center rounded-2xl bg-good-soft text-2xl">🎨</span>
      <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">You&apos;re in!</h1>
      <p className="mt-2 text-[15px] text-muted">Pick the name and username people will see. You can change your name later on your profile.</p>

      {/* Live preview of their profile card */}
      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-[0_6px_18px_-14px_rgb(30_26_61/0.4)]">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary-2 to-[#e2698d] text-lg font-extrabold text-white">
          {(form.displayName.trim()[0] ?? '?').toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-bold">{form.displayName.trim() || 'Your name'}</span>
          <span className="block truncate text-sm text-muted">@{form.username || 'username'}</span>
        </span>
      </div>
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <label className="label" htmlFor="displayName">
            Your name
          </label>
          <input
            id="displayName"
            className="h-12 w-full rounded-2xl border border-line bg-surface px-4 text-[15px] outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15"
            required
            maxLength={60}
            autoComplete="name"
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
          />
        </div>
        <div>
          <label className="label" htmlFor="username">
            Username
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">@</span>
            <input
              id="username"
              className="h-12 w-full rounded-2xl border border-line bg-surface pl-8 pr-4 text-[15px] outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15"
              required
              minLength={3}
              maxLength={30}
              pattern="[a-z0-9][a-z0-9._]{1,28}[a-z0-9]"
              autoCapitalize="none"
              spellCheck={false}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '') })}
            />
          </div>
          <p className="mt-1 text-xs text-muted">
            3–30 letters, numbers, dots or underscores. This is your profile link and can only be changed in your first week.
          </p>
        </div>
        <ErrorBox error={save.error} />
        <button type="submit" className="btn btn-primary h-12 w-full rounded-2xl text-[15px]" disabled={save.isPending}>
          {save.isPending ? <Spinner /> : 'Continue'}
        </button>
        <button type="button" className="w-full text-center text-sm font-semibold text-muted" onClick={() => router.replace(next)}>
          Skip for now
        </button>
      </form>
    </div>
  );
}
