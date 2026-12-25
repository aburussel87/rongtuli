/* Copied from frontend/src/components/ui/field.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import type { ReactNode } from 'react';

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
