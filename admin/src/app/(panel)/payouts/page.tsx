'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { ListView, PageHeader, StatusPill, TableCard, useList } from '@/components/admin';
import { Check, Clock, Close, Shield, Wallet } from '@/components/icons';
import { Busy, ErrorBox, Modal, Tabs } from '@/components/ui';
import { post } from '@/lib/api';
import { date, money } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface Payout {
  id: string;
  orderId: string | null;
  commissionId: string | null;
  amountCents: number;
  feeCents: number;
  description: string;
  status: string;
  availableAt: string;
  paidAt: string | null;
  seller: { username: string; displayName: string };
}

const TABS = [
  { value: '', label: 'All', icon: Wallet },
  { value: 'PENDING', label: 'Scheduled', icon: Clock },
  { value: 'HELD', label: 'On hold', icon: Shield },
  { value: 'PAID', label: 'Paid', icon: Check },
  { value: 'CANCELLED', label: 'Cancelled', icon: Close },
];

export default function PayoutsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [confirm, setConfirm] = useState(false);
  const q = useList<Payout>('payouts', '/admin/payouts', { status });
  const release = useMutation({
    mutationFn: () => post<{ released: number }>('/admin/payouts/release-due'),
    onSuccess: (r) => {
      toast(r.released ? `Released ${r.released} payout${r.released > 1 ? 's' : ''}` : 'Nothing was due yet', { tone: 'good' });
      setConfirm(false);
      void qc.invalidateQueries({ queryKey: ['payouts'] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Payouts"
        note="Money goes to an artist once the buyer confirms, or stays silent long enough. It is sent automatically within minutes."
        action={
          <button className="btn btn-primary" onClick={() => setConfirm(true)}>
            Release due payouts now
          </button>
        }
      />
      <Tabs tabs={TABS} value={status} onChange={setStatus} />
      <ListView query={q}>
        {(rows) => (
          <TableCard empty={rows.length === 0}>
            <thead>
              <tr>
                <th>For</th>
                <th>Seller</th>
                <th>Fee</th>
                <th>Amount</th>
                <th>Available / paid</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="main">{p.orderId ? <Link href={`/orders/${p.orderId}`} className="hover:underline">{p.description}</Link> : p.description}</td>
                  <td data-label="Seller">@{p.seller.username}</td>
                  <td data-label="Fee">{money(p.feeCents)}</td>
                  <td data-label="Amount" className="font-semibold">
                    {money(p.amountCents)}
                  </td>
                  <td data-label="Available / paid">{date(p.paidAt ?? p.availableAt)}</td>
                  <td className="actions">
                    <StatusPill status={p.status} label={p.status === 'PENDING' ? 'Scheduled' : p.status === 'HELD' ? 'On hold' : undefined} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
        )}
      </ListView>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Release due payouts?">
        <p className="text-sm text-ink-2">Pays every scheduled payout whose date has passed. Payouts on hold are not touched. In test mode no real money moves.</p>
        <ErrorBox error={release.error} />
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={release.isPending} onClick={() => release.mutate()}>
            <Busy on={release.isPending}>
              Release
            </Busy>
          </button>
        </div>
      </Modal>
    </div>
  );
}
