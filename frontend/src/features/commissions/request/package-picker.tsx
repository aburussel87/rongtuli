'use client';
import { money } from '@/lib/format';
import type { CommissionPackage } from '@/lib/types';

export function PackagePicker({ packages, packageId, onPick }: { packages: CommissionPackage[]; packageId: string | null; onPick: (id: string) => void }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {packages.map((p) => (
        <button
          type="button"
          key={p.id}
          onClick={() => onPick(p.id)}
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
  );
}
