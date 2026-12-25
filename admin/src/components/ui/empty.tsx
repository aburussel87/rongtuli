/* Copied from frontend/src/components/ui/empty.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import type { ReactNode } from 'react';

export function Empty({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="paint-pan blob mb-4 h-16 w-16" />
      <p className="font-display text-lg font-bold">{title}</p>
      {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
