'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Busy, ErrorBox, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { get, patch } from '@/lib/api';
import { useToast } from '@/lib/toast';

interface CommissionProfile {
  username: string;
  commissionsOpen: boolean;
  commissionSlots: number;
  commissionReplyDays: number;
  adultConfirmedAt: string | null;
}

export function CommissionSettings() {
  const qc = useQueryClient();
  const toast = useToast();
  const { gate, dialog } = useAdultGate();
  const profile = useQuery({ queryKey: ['my-profile'], queryFn: () => get<CommissionProfile>('/me/profile') });
  const [form, setForm] = useState({ open: false, slots: '3', replyDays: '3' });
  useEffect(() => {
    if (profile.data) setForm({ open: profile.data.commissionsOpen, slots: String(profile.data.commissionSlots), replyDays: String(profile.data.commissionReplyDays) });
  }, [profile.data]);
  const save = useMutation({
    mutationFn: () => patch('/me/profile', { commissionsOpen: form.open, commissionSlots: Number(form.slots), commissionReplyDays: Number(form.replyDays) }),
    onSuccess: () => {
      toast('Commission settings saved', { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['my-profile'] });
      void qc.invalidateQueries({ queryKey: ['studio'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
  if (profile.isLoading) return <Skeleton of="lines" />;
  if (!profile.data) return <ErrorBox error={profile.error} />;
  return (
    <form
      className="card space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (form.open) gate(() => save.mutate());
        else save.mutate();
      }}
    >
      <h2 className="h2">Settings</h2>
      <label className="flex items-center gap-3 text-sm font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.open} onChange={(e) => setForm({ ...form, open: e.target.checked })} />
        Taking commissions
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Open slots" hint="Max commissions in progress at once">
          <input className="field" type="number" min={1} max={20} value={form.slots} onChange={(e) => setForm({ ...form, slots: e.target.value })} />
        </Field>
        <Field label="Reply within (days)">
          <input className="field" type="number" min={1} max={14} value={form.replyDays} onChange={(e) => setForm({ ...form, replyDays: e.target.value })} />
        </Field>
      </div>
      <ErrorBox error={save.error} />
      <button className="btn btn-primary w-full" disabled={save.isPending}>
        <Busy on={save.isPending}>
          Save
        </Busy>
      </button>
      <p className="text-center text-xs text-muted">
        Buyers see your page at{' '}
        <Link href={`/commission/${profile.data.username}`} className="link">
          /commission/{profile.data.username}
        </Link>
      </p>
      {dialog}
    </form>
  );
}
