'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { get, post } from '@/lib/api';
import type { Me } from '@/lib/types';
import { ErrorBox, Spinner } from './ui';

/** Only same-site relative paths are allowed as a post-login destination (no open redirects). */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

const RESEND_SECONDS = 30;

/**
 * Members sign in (or join) with Google or with a one-time code sent to their email.
 * There are no member passwords. A new account is created on first sign-in.
 */
export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const next = safeNext(params.get('next'));
  const urlError = params.get('error');

  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => get<{ google: boolean; emailCode: boolean }>('/auth/providers'),
    staleTime: 5 * 60_000,
  });

  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = useMutation({
    mutationFn: () => post<{ ok: true; message: string }>('/auth/email-code', { email }),
    onSuccess: () => {
      setStep('code');
      setCode('');
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    },
  });

  const verify = useMutation({
    mutationFn: () => post<{ user: Me; isNew: boolean }>('/auth/email-code/verify', { email, code }),
    onSuccess: async ({ isNew }) => {
      await qc.invalidateQueries({ queryKey: ['me'] });
      qc.removeQueries({ queryKey: ['feed'] });
      router.replace(isNew ? `/welcome?next=${encodeURIComponent(next)}` : next);
    },
  });

  const googleHref = `/api/auth/google${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`;
  const joining = mode === 'signup';

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">{joining ? 'Join Rongtuli' : 'Welcome back'}</h1>
      <p className="mt-1 text-sm text-muted">
        {joining
          ? 'Post your work, follow artists, buy and commission. No password needed.'
          : 'Sign in to see new work from artists you follow. New here? The same steps create your account.'}
      </p>

      {urlError && step === 'email' && (
        <div className="mt-5">
          <ErrorBox error={urlError} />
        </div>
      )}

      {step === 'email' && (
        <>
          {providers.data?.google && (
            <>
              {/* A full page navigation: the API redirects to Google and back. */}
              <a href={googleHref} className="btn btn-soft mt-6 w-full justify-center gap-3 bg-white">
                <GoogleLogo />
                Continue with Google
              </a>
              <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-muted">
                <span className="h-px flex-1 bg-line" />
                or use your email
                <span className="h-px flex-1 bg-line" />
              </div>
            </>
          )}

          <form
            className={`${providers.data?.google ? '' : 'mt-6'} space-y-4`}
            onSubmit={(e) => {
              e.preventDefault();
              send.mutate();
            }}
          >
            <div>
              <label className="label" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                type="email"
                className="field"
                autoComplete="email"
                inputMode="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value.trim())}
                placeholder="you@example.com"
              />
            </div>
            <ErrorBox error={send.error} />
            <button type="submit" className="btn btn-primary w-full justify-center" disabled={send.isPending}>
              {send.isPending ? <Spinner /> : 'Email me a sign-in code'}
            </button>
          </form>
        </>
      )}

      {step === 'code' && (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            verify.mutate();
          }}
        >
          <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm">
            We sent a code to <b className="break-all">{email}</b>. It works for 10 minutes.
          </p>
          <div>
            <label className="label" htmlFor="code">
              Sign-in code
            </label>
            <input
              ref={codeRef}
              id="code"
              className="field text-center text-2xl font-bold tracking-[0.4em]"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="\d{4,8}"
              maxLength={8}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
            />
          </div>
          <ErrorBox error={verify.error} />
          <button type="submit" className="btn btn-primary w-full justify-center" disabled={verify.isPending || code.length < 4}>
            {verify.isPending ? <Spinner /> : joining ? 'Create my account' : 'Sign in'}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <button type="button" className="font-semibold text-primary" onClick={() => { setStep('email'); verify.reset(); }}>
              Use a different email
            </button>
            <button
              type="button"
              className="font-semibold text-primary disabled:text-muted"
              disabled={wait > 0 || send.isPending}
              onClick={() => send.mutate()}
            >
              {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
            </button>
          </div>
          <ErrorBox error={step === 'code' ? send.error : null} />
        </form>
      )}

      <p className="mt-6 text-xs leading-relaxed text-muted">
        By continuing, you agree to the{' '}
        <Link href="/legal/terms" className="font-semibold text-ink underline">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/legal/privacy" className="font-semibold text-ink underline">
          Privacy Policy
        </Link>{' '}
        and confirm you are 13 or older.
      </p>
    </div>
  );
}
