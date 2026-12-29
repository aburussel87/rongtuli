'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Plus } from '@/components/icons';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { del, get, patch, post } from '@/lib/api';
import { toPaisa, money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { CommissionPackage } from '@/lib/types';

export function PackageManager() {
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({ queryKey: ['my-packages'], queryFn: () => get<CommissionPackage[]>('/me/commission-packages') });
  const [editing, setEditing] = useState<null | { id?: string; name: string; description: string; price: string; days: string; isActive: boolean }>(null);
  const done = (msg: string) => {
    toast(msg, { tone: 'good' });
    setEditing(null);
    void qc.invalidateQueries({ queryKey: ['my-packages'] });
  };
  const save = useMutation({
    mutationFn: () => {
      const e = editing!;
      const body = { name: e.name, description: e.description || undefined, priceCents: toPaisa(e.price), turnaroundDays: Number(e.days), isActive: e.isActive };
      return e.id ? patch(`/me/commission-packages/${e.id}`, body) : post('/me/commission-packages', body);
    },
    onSuccess: () => done('Package saved'),
  });
  const remove = useMutation({ mutationFn: (id: string) => del(`/me/commission-packages/${id}`), onSuccess: () => done('Package removed') });

  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="h2">Packages</h2>
        <button className="btn btn-soft btn-sm" onClick={() => setEditing({ name: '', description: '', price: '', days: '14', isActive: true })}>
          <Plus size={15} /> Add
        </button>
      </div>
      <ErrorBox error={list.error} />
      {list.isLoading && <Skeleton of="lines" />}
      {list.data?.length === 0 && <p className="text-sm text-muted">Add at least one package so buyers know what you offer.</p>}
      <ul className="space-y-2">
        {list.data?.map((p) => (
          <li key={p.id} className={`rounded-2xl bg-surface-2/70 p-3 ${p.isActive === false ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="text-xs text-muted">
                  From {money(p.priceCents)} · ~{p.turnaroundDays} days{p.isActive === false ? ' · hidden' : ''}
                </p>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  setEditing({ id: p.id, name: p.name, description: p.description ?? '', price: String(p.priceCents / 100), days: String(p.turnaroundDays), isActive: p.isActive !== false })
                }
              >
                Edit
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit package' : 'New package'}>
        {editing && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <Field label="Name">
              <input className="field" required minLength={2} maxLength={60} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Pet portrait" />
            </Field>
            <Field label="What's included">
              <textarea className="field" rows={3} maxLength={500} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="One pet, simple background, A4 digital file" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Starting price (৳)">
                <input className="field" inputMode="decimal" required value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
              </Field>
              <Field label="Turnaround (days)">
                <input className="field" type="number" min={1} max={180} required value={editing.days} onChange={(e) => setEditing({ ...editing, days: e.target.value })} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={editing.isActive} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} />
              Show to buyers
            </label>
            <ErrorBox error={save.error ?? remove.error} />
            <div className="flex flex-wrap justify-between gap-2">
              {editing.id ? (
                <button type="button" className="btn btn-ghost text-bad" disabled={remove.isPending} onClick={() => remove.mutate(editing.id!)}>
                  <Busy on={remove.isPending}>
                    Delete
                  </Busy>
                </button>
              ) : (
                <span />
              )}
              <button className="btn btn-primary" disabled={save.isPending}>
                <Busy on={save.isPending}>
                  Save package
                </Busy>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
