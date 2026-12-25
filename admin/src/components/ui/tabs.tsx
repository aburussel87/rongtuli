/* Copied from frontend/src/components/ui/tabs.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import type { ComponentType } from 'react';
import { useSlidingMark } from '@/components/motion/use-sliding-mark';

export type TabIcon = ComponentType<{ size?: number; className?: string }>;

/**
 * Sections of a page, always in one line. Laptops show their names; phones show icons, with the name
 * beside the selected one. The line under them glides to the selected one.
 */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; icon: TabIcon; count?: number }[]; value: T; onChange: (v: T) => void }) {
  const box = useSlidingMark<HTMLDivElement>(value);
  return (
    <div ref={box} className="relative mb-5 flex items-center border-b border-line sm:gap-x-1">
      <span aria-hidden className="mark after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:rounded-full after:bg-primary" />
      {tabs.map(({ value: v, label, icon: Icon, count }) => {
        const on = v === value;
        return (
          <button
            key={v}
            type="button"
            aria-label={count === undefined ? label : `${label} (${count})`}
            aria-pressed={on}
            data-on={on || undefined}
            title={label}
            onClick={() => onChange(v)}
            className={`relative flex h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap px-1 text-[13px] font-semibold transition-colors max-sm:flex-auto sm:px-4 sm:text-sm ${
              on ? 'text-ink' : 'text-muted hover:text-ink'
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
