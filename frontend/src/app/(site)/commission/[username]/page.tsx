'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAdultGate } from '@/components/actions';
import { Trash, Upload } from '@/components/icons';
import { Avatar, BackLink, Empty, ErrorBox, Field, PageLoader } from '@/components/ui';
import { api, get, post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { date, dollarsToCents, money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { CommissionPackage } from '@/lib/types';

interface Info {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  commissionsOpen: boolean;
  commissionSlots: number;
  commissionReplyDays: number;
  slotsLeft: number;
  packages: CommissionPackage[];
  depositPercent: number;
  changeRoundsIncluded: number;
}

export default function CommissionRequestPage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const toast = useToast();
  const { me, loading } = useMe();
  const { gate, dialog } = useAdultGate();
  const fileInput = useRef<HTMLInputElement>(null);
  const info = useQuery({ queryKey: ['commission-info', username], queryFn: () => get<Info>(`/artists/${username}/commission-info`) });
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

  const deposit = pkg ? Math.round((pkg.priceCents * a.depositPercent) / 100) : 0;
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {a.packages.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => setPackageId(p.id)}
                  aria-pressed={p.id === packageId}
                  className={`card min-w-0 p-4 text-left transition ${p.id === packageId ? 'ring-2 ring-primary' : 'hover:-translate-y-0.5'}`}
                >
                  <p className="font-bold">{p.name}</p>
                  {p.description && <p className="mt-1 text-sm text-muted">{p.description}</p>}
                  <p className="mt-3 text-sm">
                    <span className="font-bold">From {money(p.priceCents)}</span> <span className="text-muted">· ~{p.turnaroundDays} days</span>
                  </p>
                </button>
              ))}
            </div>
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
            <div>
              <p className="label">Reference images (up to 5)</p>
              <div className="flex flex-wrap gap-3">
                {files.map((f, i) => (
                  <div key={i} className="relative h-20 w-20 overflow-hidden rounded-2xl shadow-[var(--shadow-soft)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={URL.createObjectURL(f)} alt="" className="h-full w-full object-cover" />
                    <button type="button" className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-bad" aria-label="Remove" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}>
                      <Trash size={14} />
                    </button>
                  </div>
                ))}
                {files.length < 5 && (
                  <button type="button" onClick={() => fileInput.current?.click()} className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-surface-2 text-xs font-semibold text-muted shadow-[var(--shadow-inset)]">
                    <Upload size={18} /> Add
                  </button>
                )}
              </div>
              <input
                ref={fileInput}
                type="file"
                hidden
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const list = Array.from(e.target.files ?? []).filter((f) => f.size <= 25 * 1024 * 1024);
                  setFiles((x) => [...x, ...list].slice(0, 5));
                  e.target.value = '';
                }}
              />
              <p className="hint">Only you and the artist can see these.</p>
            </div>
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

        <aside className="min-w-0">
          <div className="card sticky top-24 p-5">
            <div className="flex items-center gap-3">
              <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={44} />
              <div className="min-w-0">
                <p className="truncate font-bold">{a.displayName}</p>
                <p className="truncate text-sm text-muted">@{a.username}</p>
              </div>
            </div>
            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Package</dt>
                <dd className="truncate font-semibold">{pkg?.name ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Starting price</dt>
                <dd className="font-semibold">{money(pkg?.priceCents)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Deposit when you accept</dt>
                <dd className="font-semibold">~{money(deposit)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Change rounds</dt>
                <dd className="font-semibold">{a.changeRoundsIncluded} included</dd>
              </div>
              {neededBy && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Needed by</dt>
                  <dd className="font-semibold">{date(neededBy)}</dd>
                </div>
              )}
            </dl>
            <ol className="mt-5 space-y-1.5 rounded-2xl bg-surface-2 p-4 text-[13px] text-ink-2">
              <li>1. You send a request. Nothing is charged.</li>
              <li>2. The artist replies with a quote and date.</li>
              <li>3. Accept to pay a {a.depositPercent}% deposit.</li>
              <li>4. Approve the sketch, then pay the rest for the final file.</li>
            </ol>
            <ErrorBox error={send.error} />
            <button className="btn btn-primary mt-4 h-12 w-full text-base" disabled={!pkg || send.isPending}>
              {send.isPending ? 'Sending…' : 'Send request'}
            </button>
            <p className="mt-3 text-center text-xs text-muted">
              See the{' '}
              <Link href="/legal/commissions" className="link" target="_blank">
                commission rules
              </Link>{' '}
              for cancellations and refunds.
            </p>
          </div>
        </aside>
      </form>
      {dialog}
    </div>
  );
}
