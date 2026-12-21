'use client';
import { PushSettingsSection } from '@/components/push-settings';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAdultGate } from '@/components/actions';
import { RequireLogin } from '@/components/require-login';
import { Avatar, ErrorBox, Field, Modal, PageLoader } from '@/components/ui';
import { api, get, patch, post } from '@/lib/api';
import { useLogout } from '@/lib/auth';
import { date } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface MyProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string | null;
  location: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  adultConfirmedAt: string | null;
  createdAt: string;
}

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="card scroll-mt-24 p-5 sm:p-6">
      <h2 className="h2 mb-4">{title}</h2>
      {children}
    </section>
  );
}

function ImageButton({ kind, label, onDone }: { kind: 'avatar' | 'banner'; label: string; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const up = useMutation({
    mutationFn: (f: File) => {
      const fd = new FormData();
      fd.append('file', f);
      return api(`/me/${kind}`, { method: 'POST', body: fd });
    },
    onSuccess: () => {
      toast('Image updated', { tone: 'good' });
      onDone();
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });
  return (
    <>
      <button type="button" className="btn btn-soft btn-sm" disabled={up.isPending} onClick={() => ref.current?.click()}>
        {up.isPending ? 'Uploading…' : label}
      </button>
      <input ref={ref} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) up.mutate(f);
        e.target.value = '';
      }} />
    </>
  );
}

function SettingsInner() {
  const qc = useQueryClient();
  const toast = useToast();
  const logout = useLogout();
  const { gate, dialog } = useAdultGate();
  const p = useQuery({ queryKey: ['my-profile'], queryFn: () => get<MyProfile>('/me/profile') });
  const [form, setForm] = useState({ displayName: '', bio: '', location: '' });
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (p.data) setForm({ displayName: p.data.displayName, bio: p.data.bio ?? '', location: p.data.location ?? '' });
  }, [p.data]);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['my-profile'] });
    void qc.invalidateQueries({ queryKey: ['me'] });
  };
  const save = useMutation({
    mutationFn: () => patch('/me/profile', form),
    onSuccess: () => {
      toast('Profile saved', { tone: 'good' });
      refresh();
    },
  });
  const close = useMutation({
    mutationFn: () => post('/me/close-account'),
    onSuccess: async () => {
      await logout().catch(() => undefined);
    },
  });

  if (p.isLoading) return <PageLoader />;
  if (!p.data) return <ErrorBox error={p.error} />;
  const me = p.data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="h1">Settings</h1>
        <Link href={`/@${me.username}`} className="link text-sm">
          View your profile →
        </Link>
      </div>

      <Section title="Profile">
        <div className="mb-5 overflow-hidden rounded-2xl bg-surface-2">
          <div className="relative h-28 bg-linear-to-r from-primary-soft to-surface-2 sm:h-36">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {me.bannerUrl && <img src={me.bannerUrl} alt="" className="h-full w-full object-cover" />}
            <div className="absolute bottom-2 right-2">
              <ImageButton kind="banner" label="Change banner" onDone={refresh} />
            </div>
          </div>
          <div className="flex items-center gap-4 p-4">
            <Avatar name={me.displayName} username={me.username} url={me.avatarUrl} size={64} />
            <ImageButton kind="avatar" label="Change photo" onDone={refresh} />
          </div>
        </div>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Display name" htmlFor="displayName">
              <input id="displayName" className="field" required minLength={2} maxLength={60} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
            </Field>
            <Field label="Location" htmlFor="location">
              <input id="location" className="field" maxLength={80} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, country" />
            </Field>
          </div>
          <Field label="Bio" htmlFor="bio" hint={`${form.bio.length}/500`}>
            <textarea id="bio" className="field" rows={4} maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="What do you make? What inspires you?" />
          </Field>
          <ErrorBox error={save.error} />
          <button className="btn btn-primary" disabled={save.isPending}>
            Save profile
          </button>
        </form>
      </Section>

      <Section title="Account">
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Username</dt>
            <dd className="font-semibold">@{me.username}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted">Email</dt>
            <dd className="truncate font-semibold">{me.email}</dd>
          </div>
          <div>
            <dt className="text-muted">Member since</dt>
            <dd className="font-semibold">{date(me.createdAt)}</dd>
          </div>
        </dl>
        <div className="mt-5 rounded-2xl bg-surface-2/70 p-4 text-sm">
          <p className="font-semibold">Age confirmation</p>
          {me.adultConfirmedAt ? (
            <p className="text-muted">You confirmed you're 18 or older on {date(me.adultConfirmedAt)}. You can buy, sell and take commissions.</p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted">Buying, selling and commissions are for people aged 18 and over.</p>
              <button className="btn btn-soft btn-sm" onClick={() => gate(refresh)}>
                I'm 18 or older
              </button>
            </div>
          )}
        </div>
      </Section>

      <PushSettingsSection />

      <Section title="Signing in" id="sign-in">
        <p className="text-sm text-ink-2">
          Tulio doesn&apos;t use passwords. You sign in with Google or with a one-time code sent to{' '}
          <b className="break-all">{p.data?.email ?? 'your email'}</b>.
        </p>
      </Section>

      <Section title="Sign out or close account">
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-soft" onClick={() => void logout()}>
            Log out
          </button>
          <button className="btn btn-ghost text-bad" onClick={() => setClosing(true)}>
            Close my account
          </button>
        </div>
      </Section>

      <Modal open={closing} onClose={() => setClosing(false)} title="Close your account?">
        <p className="text-sm text-ink-2">
          Your profile and artworks will be hidden and you'll be signed out. Finish or cancel open orders and commissions first. Records we must keep for tax and disputes are retained as described in the{' '}
          <Link href="/legal/privacy" className="link">
            privacy policy
          </Link>
          .
        </p>
        <ErrorBox error={close.error} />
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setClosing(false)}>
            Keep my account
          </button>
          <button className="btn btn-danger" disabled={close.isPending} onClick={() => close.mutate()}>
            Close account
          </button>
        </div>
      </Modal>
      {dialog}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <RequireLogin>
      <SettingsInner />
    </RequireLogin>
  );
}
