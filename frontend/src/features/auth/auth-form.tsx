'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CodeStep } from './code-step';
import { EmailStep } from './email-step';
import { safeNext } from './safe-next';
import { SignedInNotice } from './signed-in-notice';
import { useEmailSignIn } from './use-email-sign-in';

/**
 * Members sign in (or join) with Google or with a one-time code sent to their email.
 * There are no member passwords. A new account is created on first sign-in.
 */
export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const signIn = useEmailSignIn(next);
  const { step } = signIn;
  const joining = mode === 'signup';

  if (step === 'done') return <SignedInNotice />;

  return (
    <div className="animate-[rise_0.35s_ease-out]">
      {/* Steps */}
      <div className="mb-6 flex items-center gap-2" aria-hidden>
        <span className={`h-1.5 rounded-full transition-all duration-300 ${step === 'email' ? 'w-8 bg-primary' : 'w-4 bg-primary/40'}`} />
        <span className={`h-1.5 rounded-full transition-all duration-300 ${step === 'code' ? 'w-8 bg-primary' : 'w-4 bg-line'}`} />
      </div>

      {step === 'email' && <EmailStep signIn={signIn} joining={joining} next={next} urlError={params.get('error')} />}
      {step === 'code' && <CodeStep signIn={signIn} joining={joining} />}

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
