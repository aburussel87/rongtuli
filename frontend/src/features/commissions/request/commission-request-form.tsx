'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BackLink, Empty, ErrorBox, Field, PageLoader } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { api, get, post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { dollarsToCents } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { PackagePicker } from './package-picker';
import { ReferencePicker } from './reference-picker';
import { RequestSummary } from './request-summary';
import type { CommissionInfo } from './types';

export function CommissionRequestForm({ username }: { username: string }) {
  const router = useRouter();
  const toast = useToast();
  const { me, loading } = useMe();
  const { gate, dialog } = useAdultGate();
  const info = useQuery({ queryKey: ['commission-info', username], queryFn: () => get<CommissionInfo>(`/artists/${username}/commission-info`) });
  const [packageId, setPackageId] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [brief, setBrief] = useState('');
  const [intendedUse, setIntendedUse] = useState<'PERSONAL' | 'COMMERCIAL'>('PERSONAL');
  const [neededBy, setNeededBy] = useState('');
  const [budget, setBudget] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=/commission/${username}`);
  }, [loading, me, router, username]);
  useEffect(() => {
    if (info.data && !packageId) setPackageId(info.data.packages[0]?.id ?? null);
  }, [info.data, packageId]);

  const send = useMutation({
    mutationFn: async () => {
      const c = await post<{ id: string }>('/commissions', {
        artistUsername: username,
        packageId,
        subject: subject.trim() || undefined,
        brief,
        intendedUse,
        neededBy: neededBy || undefined,
        budgetCents: dollarsToCents(budget),
      });
      if (files.length) {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        try {
          await api(`/commissions/${c.id}/references`, { method: 'POST', body: fd });
        } catch {
          toast('Request sent, but the reference images could not be uploaded. Add them from the commission page.', { tone: 'bad' });
        }
      }
      return c;
    },
    onSuccess: (c) => {
      toast('Request sent! The artist will reply with a quote.', { tone: 'good' });
      router.push(`/commissions/${c.id}`);
    },
  });

  if (loading || info.isLoading) return <PageLoader />;
  if (info.error || !info.data) return <ErrorBox error={info.error ?? 'Artist not found'} />;
  const a = info.data;
  const pkg = a.packages.find((p) => p.id === packageId) ?? null;

  if (me?.username === a.username) {
    return <Empty title="This is your own commission page" body="Buyers see the packages below when they ask you for a commission." action={<Link href="/studio/commissions" className="btn btn-primary">Manage packages</Link>} />;
  }
  if (!a.commissionsOpen || a.packages.length === 0 || a.slotsLeft === 0) {
    return (
      <Empty
        title={`${a.displayName} isn't taking commissions right now`}
        body="Follow them to hear when slots open up again."
        action={
          <Link href={`/@${a.username}`} className="btn btn-primary">
            Back to profile
          </Link>
        }
      />
    );
  }

  const minDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  return (
    <div>
      <BackLink href={`/@${a.username}`}>{a.displayName}</BackLink>
      <h1 className="h1">Commission {a.displayName}</h1>
      <p className="mt-1 text-sm text-muted">
        Usually replies within {a.commissionReplyDays} day{a.commissionReplyDays === 1 ? '' : 's'} · {a.slotsLeft} of {a.commissionSlots} slots open
      </p>

      <form
        className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"
        onSubmit={(e) => {
          e.preventDefault();
          gate(() => send.mutate());
        }}
      >
        <div className="min-w-0 space-y-6">
          <section>
            <h2 className="mb-3 text-sm font-bold">1. Choose a package</h2>
            <PackagePicker packages={a.packages} packageId={packageId} onPick={setPackageId} />
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold">2. Describe what you'd like</h2>
            <Field label="Short title (optional)" htmlFor="subject" hint="e.g. your pet's name or the album title">
              <input id="subject" className="field" maxLength={40} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Biscuit" />
            </Field>
            <Field label="Your brief" htmlFor="brief" hint="Subject, mood, colours, size, anything that must or must not be in it.">
              <textarea
                id="brief"
                className="field"
                rows={6}
                required
                minLength={10}
                maxLength={3000}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="A portrait of my dog Biscuit sitting in the garden in warm evening light…"
              />
            </Field>
            <ReferencePicker files={files} setFiles={setFiles} />
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold">3. A few details</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="How will you use it?" htmlFor="use">
                <select id="use" className="field" value={intendedUse} onChange={(e) => setIntendedUse(e.target.value as 'PERSONAL' | 'COMMERCIAL')}>
                  <option value="PERSONAL">Personal use</option>
                  <option value="COMMERCIAL">Commercial use</option>
                </select>
              </Field>
              <Field label="Needed by (optional)" htmlFor="needed">
                <input id="needed" type="date" min={minDate} className="field" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
              </Field>
              <Field label="Budget in USD (optional)" htmlFor="budget">
                <input id="budget" inputMode="decimal" className="field" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder={pkg ? String(pkg.priceCents / 100) : ''} />
              </Field>
            </div>
            {intendedUse === 'COMMERCIAL' && <p className="hint">Commercial use (merch, covers, ads) usually costs more. The artist will include it in their quote.</p>}
          </section>
        </div>

        <RequestSummary a={a} pkg={pkg} neededBy={neededBy} error={send.error} sending={send.isPending} />
      </form>
      {dialog}
    </div>
  );
}
