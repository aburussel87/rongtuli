import type { ReactNode } from 'react';

/** Name on the left, value on the right. A row without a value is left out. */
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="space-y-1.5 text-sm">
      {rows
        .filter(([, v]) => v !== null && v !== undefined && v !== false && v !== '')
        .map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-muted">{k}</dt>
            <dd className="min-w-0 break-words text-right font-semibold">{v}</dd>
          </div>
        ))}
    </dl>
  );
}
