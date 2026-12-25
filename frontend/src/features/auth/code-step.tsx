'use client';
import { ErrorBox, Spinner } from '@/components/ui';
import { MailIcon } from './auth-icons';
import { OtpInput } from './otp-input';
import { RESEND_SECONDS, type EmailSignIn } from './use-email-sign-in';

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

/** "ab***@gmail.com": enough to recognise, not enough to read over a shoulder. */
const maskEmail = (email: string) => {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  return `${user.slice(0, 2)}${user.length > 2 ? '•••' : ''}@${domain}`;
};

/** Step 2: the one-time code, with a resend countdown. */
export function CodeStep({ signIn, joining }: { signIn: EmailSignIn; joining: boolean }) {
  const { codeLength, setStep, email, code, setCode, wait, wrong, send, verify } = signIn;
  return (
    <div className="animate-[rise_0.3s_ease-out]">
      <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <MailIcon />
      </span>
      <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">Check your email</h1>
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
  );
}
