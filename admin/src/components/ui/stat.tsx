/* Copied from frontend/src/components/ui/stat.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import type { ReactNode } from 'react';

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="card min-w-0 p-5 transition duration-300 hover:-translate-y-1">
      <p className="truncate text-[13px] text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{value}</p>
    </div>
  );
}
