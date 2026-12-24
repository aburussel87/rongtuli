'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Filters, PageHeader, Pager, Select, StatusPill, TableCard, useList } from '@/components/admin';
import { Busy, ErrorBox, Modal, PageLoader } from '@/components/ui';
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
        sub="Scheduled payouts are released automatically every few minutes once they're due. Held payouts wait for a dispute decision."
        action={
          <button className="btn btn-primary" onClick={() => setConfirm(true)}>
            Release due payouts now
          </button>
        }
      />
      <Filters>
        <Select label="Status" value={status} onChange={setStatus} options={[['', 'Any status'], ['PENDING', 'Scheduled'], ['HELD', 'On hold'], ['PAID', 'Paid'], ['CANCELLED', 'Cancelled']]} />
      </Filters>
      <ErrorBox error={q.error} />
      {q.isLoading ? (
        <PageLoader />
      ) : (
        q.data && (
          <>
            <TableCard empty={q.data.data.length === 0}>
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
                {q.data.data.map((p) => (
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
            <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
          </>
        )
      )}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Release due payouts?">
        <p className="text-sm text-ink-2">Pays every scheduled payout whose date has passed. Held payouts are not touched. In test mode no real money moves.</p>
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
