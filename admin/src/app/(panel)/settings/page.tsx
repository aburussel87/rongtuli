'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin';
import { Busy, ErrorBox, Field, PageLoader } from '@/components/ui';
import { api, get } from '@/lib/api';
import { useToast } from '@/lib/toast';

interface Settings {
  platformFeePercent: number;
  commissionFeePercent: number;
  payoutDelayDays: number;
  announcement: string | null;
  updatedAt?: string;
}

export default function SettingsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['settings'], queryFn: () => get<Settings>('/admin/settings') });
  const [form, setForm] = useState({ platformFeePercent: '', commissionFeePercent: '', payoutDelayDays: '', announcement: '' });
  useEffect(() => {
    if (q.data)
      setForm({
        platformFeePercent: String(q.data.platformFeePercent),
        commissionFeePercent: String(q.data.commissionFeePercent),
        payoutDelayDays: String(q.data.payoutDelayDays),
        announcement: q.data.announcement ?? '',
      });
  }, [q.data]);
  const save = useMutation({
    mutationFn: () =>
      api('/admin/settings', {
        method: 'PUT',
        body: {
          platformFeePercent: Number(form.platformFeePercent),
          commissionFeePercent: Number(form.commissionFeePercent),
          payoutDelayDays: Number(form.payoutDelayDays),
          announcement: form.announcement,
        },
      }),
    onSuccess: () => {
      toast('Settings saved', { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['settings'] });
    },
  });
  if (q.isLoading) return <PageLoader />;
  if (!q.data) return <ErrorBox error={q.error} />;

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" sub="Changes apply to new orders and commissions only. Existing ones keep the fee they were placed with." />
      <form
        className="card space-y-5 p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Sales fee (%)" hint="Taken from the item price">
            <input className="field" type="number" min={0} max={50} required value={form.platformFeePercent} onChange={(e) => setForm({ ...form, platformFeePercent: e.target.value })} />
          </Field>
          <Field label="Commission fee (%)">
            <input className="field" type="number" min={0} max={50} required value={form.commissionFeePercent} onChange={(e) => setForm({ ...form, commissionFeePercent: e.target.value })} />
          </Field>
          <Field label="Payout delay (days)" hint="After delivery">
            <input className="field" type="number" min={0} max={60} required value={form.payoutDelayDays} onChange={(e) => setForm({ ...form, payoutDelayDays: e.target.value })} />
          </Field>
        </div>
        <Field label="Site announcement" hint="Shown in a bar at the top of the public site. Leave empty to hide it.">
          <textarea className="field" rows={2} maxLength={300} value={form.announcement} onChange={(e) => setForm({ ...form, announcement: e.target.value })} placeholder="e.g. Holiday shipping cut-off is Dec 18." />
        </Field>
        <p className="text-xs text-muted">The policy pages quote a 10% sales fee, 8% commission fee and 3-day payout delay. Update them if you change these.</p>
        <ErrorBox error={save.error} />
        <button className="btn btn-primary" disabled={save.isPending}>
          <Busy on={save.isPending}>
            Save settings
          </Busy>
        </button>
      </form>
    </div>
  );
}
