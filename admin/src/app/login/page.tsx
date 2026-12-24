'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { ErrorBox, Field, PageLoader } from '@/components/ui';
import { post } from '@/lib/api';
import { useLogout, useStaff, type Staff } from '@/lib/auth';

/** Only same-panel paths are allowed as a return target. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/login') ? n : '/');

function Login() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const qc = useQueryClient();
  const logout = useLogout();
  const { me, signedInNonStaff } = useStaff();
  const [form, setForm] = useState({ login: '', password: '', trust: false });
  useEffect(() => {
    if (me) router.replace(me.mustChangePassword ? `/change-password?next=${encodeURIComponent(next)}` : next);
  }, [me, next, router]);

  const m = useMutation({
    // Only staff accounts can sign in here; members use Google or an email code on the website.
    mutationFn: async () => (await post<{ user: Staff }>('/auth/staff/login', form)).user,
    onSuccess: (user) => {
      qc.setQueryData(['me'], user);
      router.replace(user.mustChangePassword ? `/change-password?next=${encodeURIComponent(next)}` : next);
    },
  });

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink p-4">
      <div className="card w-full max-w-sm p-6 sm:p-8">
        <p className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <BrandMark size={32} />
          tulio <span className="text-sm font-semibold text-muted">admin</span>
        </p>
        <h1 className="h2 mt-6">Staff sign in</h1>
        {signedInNonStaff && (
          <p className="mt-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
            You're signed in with a member account.{' '}
            <button className="font-semibold underline" onClick={() => void logout()}>
              Sign out
            </button>{' '}
            to use a staff account.
          </p>
        )}
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <Field label="Username" htmlFor="login">
            <input id="login" className="field" required autoComplete="username" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
          </Field>
          <Field label="Password" htmlFor="password">
            <input id="password" type="password" className="field" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-primary" checked={form.trust} onChange={(e) => setForm({ ...form, trust: e.target.checked })} />
            <span>
              <span className="block font-semibold">Trust this device</span>
              <span className="block text-xs text-muted">Stay signed in for longer. Only for a device that&apos;s yours.</span>
            </span>
          </label>
          <ErrorBox error={m.error} />
          <button className="btn btn-primary w-full" disabled={m.isPending}>
            {m.isPending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-muted">
          Staff accounts are created by a super admin. Your username and temporary password arrive by email. Forgot your password? Ask a super admin to reset it.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Login />
    </Suspense>
  );
}
