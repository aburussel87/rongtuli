'use client';
import { ErrorBox, Spinner } from '@/components/ui';
import { qs } from '@/lib/api';
import { GoogleLogo, MailIcon } from './auth-icons';
import { TrustDevice } from './trust-device';
import type { EmailSignIn } from './use-email-sign-in';

/** Step 1: Google, or an email address to send a code to. */
export function EmailStep({ signIn, joining, next, urlError }: { signIn: EmailSignIn; joining: boolean; next: string; urlError: string | null }) {
  const { providers, email, setEmail, trust, setTrust, send } = signIn;
  const googleHref = `/api/auth/google${qs({ next: next !== '/' ? next : undefined, trust: trust || undefined })}`;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

  return (
    <div className="animate-[rise_0.3s_ease-out]">
      <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">
        {joining ? 'Join Tulio' : 'Welcome back'}
      </h1>
      <p className="mt-2 text-[15px] text-muted">
        {joining ? 'Share your work, sell prints and take commissions. No password needed.' : 'Sign in or create an account in seconds. No password needed.'}
      </p>

      {urlError && (
        <div className="mt-5">
          <ErrorBox error={urlError} />
        </div>
      )}

      {/* Above both ways in, since it applies to either. */}
      <div className="mt-6">
        <TrustDevice checked={trust} onChange={setTrust} />
      </div>

      <div className="mt-4 space-y-3">
        {providers.isLoading ? (
          <div className="flex h-12 items-center justify-center text-primary">
            <Spinner />
          </div>
        ) : (
          providers.data?.google && (
            // A full page navigation: the API redirects to Google and back.
            <a
              href={googleHref}
              className="group flex h-12 w-full items-center justify-center gap-3 rounded-2xl border border-line bg-surface text-[15px] font-semibold text-ink shadow-[0_6px_18px_-12px_rgb(30_26_61/0.4)] transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_12px_28px_-14px_rgb(61_54_216/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
            className="h-12 w-full rounded-2xl border border-line bg-surface pl-12 pr-4 text-[15px] text-ink shadow-[0_6px_18px_-14px_rgb(30_26_61/0.4)] outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/15"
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
  );
}
