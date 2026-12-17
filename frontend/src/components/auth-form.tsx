'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, get, post } from '@/lib/api';
import type { Me } from '@/lib/types';
import { OtpInput } from './otp-input';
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

function MailIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

/** Progress ring around the resend countdown. */
function Countdown({ seconds, total }: { seconds: number; total: number }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" className="-rotate-90" aria-hidden>
      <circle cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <circle cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - seconds / total)} className="transition-[stroke-dashoffset] duration-1000 ease-linear" />
    </svg>
  );
}

const RESEND_SECONDS = 30;

/** "ab***@gmail.com": enough to recognise, not enough to read over a shoulder. */
const maskEmail = (email: string) => {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  return `${user.slice(0, 2)}${user.length > 2 ? '•••' : ''}@${domain}`;
};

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
    queryFn: () => get<{ google: boolean; emailCode: boolean; codeLength: number }>('/auth/providers'),
    staleTime: 5 * 60_000,
  });
  const codeLength = providers.data?.codeLength ?? 6;

  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [wrong, setWrong] = useState(0);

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
    },
  });

  const verify = useMutation({
    mutationFn: (c: string) => post<{ user: Me; isNew: boolean }>('/auth/email-code/verify', { email, code: c }),
    onSuccess: async ({ isNew }) => {
      setStep('done');
      await qc.invalidateQueries({ queryKey: ['me'] });
      qc.removeQueries({ queryKey: ['feed'] });
      // A short beat on the success tick, then on.
      setTimeout(() => router.replace(isNew ? `/welcome?next=${encodeURIComponent(next)}` : next), 450);
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 401) {
        setCode('');
        setWrong((n) => n + 1);
      }
    },
  });

  const googleHref = `/api/auth/google${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`;
  const joining = mode === 'signup';
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

  if (step === 'done') {
    return (
      <div className="flex flex-col items-center py-10 text-center" aria-live="polite">
        <span className="flex h-16 w-16 animate-[pop_0.45s_ease-out] items-center justify-center rounded-full bg-good text-white shadow-[0_14px_30px_-10px_rgb(31_122_73/0.6)]">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
        <p className="mt-4 text-lg font-extrabold">You&apos;re signed in</p>
        <p className="text-sm text-muted">Taking you there…</p>
      </div>
    );
  }

  return (
    <div className="animate-[rise_0.35s_ease-out]">
      {/* Steps */}
      <div className="mb-6 flex items-center gap-2" aria-hidden>
        <span className={`h-1.5 rounded-full transition-all duration-300 ${step === 'email' ? 'w-8 bg-primary' : 'w-4 bg-primary/40'}`} />
        <span className={`h-1.5 rounded-full transition-all duration-300 ${step === 'code' ? 'w-8 bg-primary' : 'w-4 bg-line'}`} />
      </div>

      {step === 'email' && (
        <div key="email" className="animate-[rise_0.3s_ease-out]">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
            {joining ? 'Join Rongtuli' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-[15px] text-muted">
            {joining ? 'Share your work, sell prints and take commissions. No password needed.' : 'Sign in or create an account in seconds. No password needed.'}
          </p>

          {urlError && (
            <div className="mt-5">
              <ErrorBox error={urlError} />
            </div>
          )}

          <div className="mt-7 space-y-3">
            {providers.isLoading ? (
              <div className="h-12 animate-pulse rounded-2xl bg-surface-2" />
            ) : (
              providers.data?.google && (
                // A full page navigation: the API redirects to Google and back.
                <a
                  href={googleHref}
                  className="group flex h-12 w-full items-center justify-center gap-3 rounded-2xl border border-line bg-white text-[15px] font-semibold text-ink shadow-[0_6px_18px_-12px_rgb(30_26_61/0.4)] transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_12px_28px_-14px_rgb(61_54_216/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <GoogleLogo />
                  Continue with Google
                </a>
              )
            )}
          </div>

          {providers.data?.google && (
            <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              <span className="h-px flex-1 bg-linear-to-r from-transparent to-line" />
              or with email
              <span className="h-px flex-1 bg-linear-to-l from-transparent to-line" />
            </div>
          )}

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (emailOk) send.mutate();
            }}
          >
            <label htmlFor="email" className="sr-only">
              Email address
            </label>
            <div className="group relative">
              <MailIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted transition group-focus-within:text-primary" />
              <input
                id="email"
                type="email"
                className="h-12 w-full rounded-2xl border border-line bg-white pl-12 pr-4 text-[15px] text-ink shadow-[0_6px_18px_-14px_rgb(30_26_61/0.4)] outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/15"
                autoComplete="email"
                inputMode="email"
                autoFocus={!providers.data?.google}
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value.trim())}
                placeholder="you@example.com"
              />
            </div>
            <ErrorBox error={send.error} />
            <button type="submit" className="btn btn-primary h-12 w-full rounded-2xl text-[15px]" disabled={send.isPending || !emailOk}>
              {send.isPending ? <Spinner /> : 'Send me a sign-in code'}
              {!send.isPending && (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              )}
            </button>
          </form>
        </div>
      )}

      {step === 'code' && (
        <div key="code" className="animate-[rise_0.3s_ease-out]">
          <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <MailIcon />
          </span>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-[32px]">Check your email</h1>
          <p className="mt-2 text-[15px] text-muted">
            Enter the {codeLength}-digit code we sent to{' '}
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 font-semibold text-ink transition hover:bg-primary-soft"
              onClick={() => {
                setStep('email');
                verify.reset();
              }}
              title="Use a different email"
            >
              {maskEmail(email)}
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M4 20h4L19 9l-4-4L4 16v4z" />
              </svg>
              <span className="sr-only">(change)</span>
            </button>
          </p>

          <form
            className="mt-7 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length === codeLength) verify.mutate(code);
            }}
          >
            <OtpInput
              key={wrong}
              length={codeLength}
              value={code}
              onChange={(v) => {
                setCode(v);
                if (verify.isError) verify.reset();
              }}
              onComplete={(v) => !verify.isPending && verify.mutate(v)}
              disabled={verify.isPending}
              invalid={verify.isError && wrong > 0}
              autoFocus
            />
            <div className="min-h-5 text-center text-sm" aria-live="polite">
              {verify.isPending ? (
                <span className="inline-flex items-center gap-2 text-muted">
                  <Spinner /> Checking…
                </span>
              ) : verify.isError ? (
                <span className="font-semibold text-bad">{verify.error.message}</span>
              ) : null}
            </div>
            <button type="submit" className="btn btn-primary h-12 w-full rounded-2xl text-[15px]" disabled={verify.isPending || code.length !== codeLength}>
              {joining ? 'Create my account' : 'Sign in'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center text-sm">
            {wait > 0 ? (
              <span className="inline-flex items-center gap-2 text-muted">
                <Countdown seconds={wait} total={RESEND_SECONDS} />
                Resend code in {wait}s
              </span>
            ) : (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline disabled:text-muted"
                disabled={send.isPending}
                onClick={() => {
                  setCode('');
                  verify.reset();
                  send.mutate();
                }}
              >
                {send.isPending ? <Spinner /> : '↻'} Didn&apos;t get it? Send a new code
              </button>
            )}
          </div>
          {send.isError && (
            <div className="mt-3">
              <ErrorBox error={send.error} />
            </div>
          )}
          <p className="mt-4 text-center text-xs text-muted">Can&apos;t find it? Check your spam or promotions folder.</p>
        </div>
      )}

      <p className="mt-8 border-t border-line pt-5 text-center text-xs leading-relaxed text-muted">
        By continuing, you agree to our{' '}
        <Link href="/legal/terms" className="font-semibold text-ink-2 underline decoration-line underline-offset-2 hover:decoration-primary">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/legal/privacy" className="font-semibold text-ink-2 underline decoration-line underline-offset-2 hover:decoration-primary">
          Privacy Policy
        </Link>{' '}
        and confirm you are 13 or older.
      </p>
    </div>
  );
}
