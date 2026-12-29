'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, StatusPill, TableCard } from '@/components/admin';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { del, get, patch, post } from '@/lib/api';
import { date } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface Code {
  id: string;
  code: string;
  percentOff: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
  _count: { orders: number };
}

export default function DiscountsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<null | { id?: string; code: string; percentOff: string; expiresAt: string; isActive: boolean }>(null);
  const q = useQuery({ queryKey: ['discounts'], queryFn: () => get<Code[]>('/admin/discount-codes') });
  const refresh = (msg: string) => {
    toast(msg, { tone: 'good' });
    setForm(null);
    void qc.invalidateQueries({ queryKey: ['discounts'] });
  };
  const save = useMutation({
    mutationFn: () => {
      const f = form!;
      const body = { percentOff: Number(f.percentOff), isActive: f.isActive, expiresAt: f.expiresAt || undefined };
      return f.id ? patch(`/admin/discount-codes/${f.id}`, body) : post('/admin/discount-codes', { ...body, code: f.code.toUpperCase() });
    },
    onSuccess: () => refresh('Code saved'),
  });
  const remove = useMutation({ mutationFn: (id: string) => del(`/admin/discount-codes/${id}`), onSuccess: () => refresh('Code deleted') });
  const toggle = useMutation({
    mutationFn: (c: Code) => patch(`/admin/discount-codes/${c.id}`, { isActive: !c.isActive }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['discounts'] }),
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  return (
    <div>
      <PageHeader
        title="Discount codes"
        note="Codes take a percentage off item prices (not shipping). The platform absorbs the discount; artists are paid in full."
        action={
          <button className="btn btn-primary" onClick={() => setForm({ code: '', percentOff: '10', expiresAt: '', isActive: true })}>
            New code
          </button>
        }
      />
      <ErrorBox error={q.error} />
      {q.isLoading ? (
        <Skeleton of="table" />
      ) : (
        q.data && (
          <TableCard empty={q.data.length === 0}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Off</th>
                <th>Used</th>
                <th>Expires</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data.map((c) => {
                const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
                return (
                  <tr key={c.id}>
                    <td className="main font-mono">{c.code}</td>
                    <td data-label="Off">{c.percentOff}%</td>
                    <td data-label="Used">{c._count.orders} orders</td>
                    <td data-label="Expires">{c.expiresAt ? date(c.expiresAt) : 'Never'}</td>
                    <td data-label="Status">
                      <StatusPill status={expired ? 'CANCELLED' : c.isActive ? 'ACTIVE' : 'DRAFT'} label={expired ? 'Expired' : c.isActive ? 'Active' : 'Off'} />
                    </td>
                    <td className="actions">
                      <div className="flex gap-1">
                        <button className="btn btn-ghost btn-sm" disabled={toggle.isPending} onClick={() => toggle.mutate(c)}>
                          <Busy on={toggle.isPending && toggle.variables.id === c.id}>
                            {c.isActive ? 'Turn off' : 'Turn on'}
                          </Busy>
                        </button>
                        <button
                          className="btn btn-soft btn-sm"
                          onClick={() => setForm({ id: c.id, code: c.code, percentOff: String(c.percentOff), expiresAt: c.expiresAt?.slice(0, 10) ?? '', isActive: c.isActive })}
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableCard>
        )
      )}
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? `Edit ${form.code}` : 'New discount code'}>
        {form && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            {!form.id && (
              <Field label="Code" hint="Letters and numbers, e.g. SPRING15">
                <input className="field font-mono uppercase" required pattern="[A-Za-z0-9_-]{3,40}" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Percent off">
                <input className="field" type="number" min={1} max={90} required value={form.percentOff} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} />
              </Field>
              <Field label="Expires (optional)">
                <input className="field" type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active
            </label>
            <ErrorBox error={save.error ?? remove.error} />
            <div className="flex flex-wrap justify-between gap-2">
              {form.id ? (
                <button type="button" className="btn btn-ghost text-bad" disabled={remove.isPending} onClick={() => remove.mutate(form.id!)}>
                  <Busy on={remove.isPending}>
                    Delete
                  </Busy>
                </button>
              ) : (
                <span />
              )}
              <button className="btn btn-primary" disabled={save.isPending}>
                <Busy on={save.isPending}>
                  Save
                </Busy>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
