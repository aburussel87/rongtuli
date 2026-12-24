'use client';
import type { ComponentType } from 'react';

export type TabIcon = ComponentType<{ size?: number; className?: string }>;

/**
 * Sections of a page, always in one line. Laptops show their names; phones show icons, with the name
 * beside the selected one.
 */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; icon: TabIcon; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mb-5 flex items-center border-b border-line sm:gap-x-1">
      {tabs.map(({ value: v, label, icon: Icon, count }) => {
        const on = v === value;
        return (
          <button
            key={v}
            type="button"
            aria-label={count === undefined ? label : `${label} (${count})`}
            aria-pressed={on}
            title={label}
            onClick={() => onChange(v)}
            className={`-mb-px flex h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-1 text-[13px] font-semibold transition max-sm:flex-auto sm:px-4 sm:text-sm ${
              on ? 'border-primary text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Icon size={20} className={`shrink-0 sm:hidden ${on ? 'text-primary' : ''}`} />
            <span className={on ? '' : 'max-sm:hidden'}>{label}</span>
            {count !== undefined && <span className="text-xs text-muted">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
