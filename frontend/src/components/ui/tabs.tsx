'use client';
import type { ReactNode } from 'react';

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  action,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5">
      {/* Phones: a dropdown plus the page's main action on the same row. */}
      <div className="flex items-center gap-2 sm:hidden">
        <select className="field min-w-0 flex-1" value={value} onChange={(e) => onChange(e.target.value as T)} aria-label="Section">
          {tabs.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
              {t.count !== undefined ? ` (${t.count})` : ''}
            </option>
          ))}
        </select>
        {action}
      </div>
      <div className="hidden flex-wrap items-center gap-x-1 gap-y-1 border-b border-line sm:flex">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              t.value === value ? 'border-primary text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 text-xs text-muted">{t.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
