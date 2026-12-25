'use client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Plus } from '@/components/icons';
import { ErrorBox } from '@/components/ui';
import { get } from '@/lib/api';
import { PriceTag } from '@/components/price-tag';
import { money } from '@/lib/format';
import { cost } from '@/lib/pricing';
import { PackDialog } from './pack-dialog';
import type { CreditPack } from './types';

/** The packs of job credits artists can buy. */
export function CreditPacks() {
  const q = useQuery({ queryKey: ['credit-packs'], queryFn: () => get<CreditPack[]>('/admin/credit-packs') });
  const [open, setOpen] = useState<CreditPack | 'new' | null>(null);
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="h2">Credit packs</h2>
      <p className="mb-5 mt-1 text-sm text-muted">What artists can buy when applying for jobs costs credits.</p>
      <ErrorBox error={q.error} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {q.data?.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => setOpen(p)} className={`w-full rounded-2xl bg-surface p-4 text-left ring-1 ring-line transition hover:-translate-y-0.5 hover:ring-primary ${p.isActive ? '' : 'opacity-60'}`}>
              <span className="block text-xl font-extrabold">{p.credits}</span>
              <span className="block text-sm text-muted">{p.isActive ? <>credits · <PriceTag cost={p.isFree ? cost(0, Math.max(p.priceCents, p.compareCents)) : cost(p.priceCents, p.compareCents)} show={money} /></> : 'credits · not on sale'}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => setOpen('new')} className="flex h-full min-h-20 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-primary ring-1 ring-line hover:bg-surface">
            <Plus size={18} /> New pack
          </button>
        </li>
      </ul>
      {open && <PackDialog pack={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
    </section>
  );
}
