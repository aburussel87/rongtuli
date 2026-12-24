'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { Busy, ErrorBox, Field, PageLoader } from '@/components/ui';
import { post } from '@/lib/api';
import { useLogout, useStaff, type Staff } from '@/lib/auth';

const safeNext = (n: string | null) =>
  n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/login') && !n.startsWith('/change-password') ? n : '/';

/** Mirrors the API's staff password rules, so problems show before submitting. */
function problem(pw: string, username: string): string | null {
  if (pw.length < 12) return 'Use at least 12 characters';
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  if (classes < 3) return 'Use at least three of: lowercase, uppercase, digits, symbols';
  if (username && pw.toLowerCase().includes(username.toLowerCase())) return 'The password must not contain your username';
  return null;
}

function ChangePassword() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const qc = useQueryClient();
  const logout = useLogout();
  const { me, loading } = useStaff();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });

  useEffect(() => {
    if (!loading && !me) router.replace('/login');
  }, [loading, me, router]);

  const m = useMutation({
    mutationFn: async () => {
      const issue = problem(form.newPassword, me?.username ?? '');
      if (issue) throw new Error(issue);
      if (form.newPassword !== form.confirm) throw new Error("The new passwords don't match");
      return (await post<{ user: Staff }>('/auth/change-password', { currentPassword: form.currentPassword, newPassword: form.newPassword })).user;
    },
    onSuccess: (user) => {
      qc.setQueryData(['me'], { ...me, ...user });
      router.replace(next);
    },
  });

  if (!me) return <PageLoader />;
  const forced = me.mustChangePassword;
  const hint = form.newPassword ? problem(form.newPassword, me.username) : null;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink p-4">
      <div className="card w-full max-w-sm p-6 sm:p-8">
        <p className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <BrandMark size={32} />
          tulio <span className="text-sm font-semibold text-muted">admin</span>
        </p>
        <h1 className="h2 mt-6">{forced ? 'Choose your password' : 'Change password'}</h1>
        <p className="mt-1 text-sm text-muted">
          {forced
            ? `Welcome, ${me.displayName.split(' ')[0]}! Replace the temporary password from your email with one only you know.`
            : 'Other devices will be signed out.'}
        </p>
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          {/* Lets password managers save the new password against the right username. */}
          <input type="text" name="username" autoComplete="username" value={me.username} readOnly hidden />
          <Field label={forced ? 'Temporary password' : 'Current password'} htmlFor="cur">
            <input id="cur" type="password" className="field" required autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
          </Field>
          <Field label="New password" htmlFor="new" hint={hint ?? '12+ characters, with three of: lowercase, uppercase, digits, symbols.'}>
            <input id="new" type="password" className="field" required minLength={12} maxLength={72} autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
          </Field>
          <Field label="Repeat new password" htmlFor="confirm">
            <input id="confirm" type="password" className="field" required autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          </Field>
          <ErrorBox error={m.error} />
          <button className="btn btn-primary w-full" disabled={m.isPending}>
            <Busy on={m.isPending} label="Saving…">
              Save password
            </Busy>
          </button>
        </form>
        <p className="mt-5 text-center text-sm">
          {forced ? (
            <button className="font-semibold text-muted" onClick={() => void logout()}>
              Sign out
            </button>
          ) : (
            <Link href={next} className="font-semibold text-muted">
              Cancel
            </Link>
          )}
        </p>
      </div>
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ChangePassword />
    </Suspense>
  );
}
