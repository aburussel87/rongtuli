'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import type { Me } from '@/lib/types';
import { safeNext } from './auth-form';
import { ErrorBox, Spinner } from './ui';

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
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">You're in! 🎨</h1>
      <p className="mt-1 text-sm text-muted">Pick the name and username people will see. You can change your name later in Settings.</p>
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
            className="field"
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
              className="field pl-8"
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
            Your profile will be at rongtuli/@{form.username || 'username'}. 3–30 letters, numbers, dots or underscores.
          </p>
        </div>
        <ErrorBox error={save.error} />
        <button type="submit" className="btn btn-primary w-full justify-center" disabled={save.isPending}>
          {save.isPending ? <Spinner /> : 'Continue'}
        </button>
        <button type="button" className="w-full text-center text-sm font-semibold text-muted" onClick={() => router.replace(next)}>
          Skip for now
        </button>
      </form>
    </div>
  );
}
