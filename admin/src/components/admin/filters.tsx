'use client';
import type { ReactNode } from 'react';
import type { TabIcon } from '@/components/ui';

export function Filters({ children }: { children: ReactNode }) {
  return <div className="mb-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">{children}</div>;
}

export function SearchField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  return <input type="search" className="field sm:w-72" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />;
}

export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <select className="field sm:w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

/** A second filter under the tabs, always in one line: phones show icons, with the name of the chosen one. */
export function ChipFilter<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string; icon: TabIcon }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="mb-4 flex gap-1 sm:gap-1.5">
      {options.map(({ value: v, label: name, icon: Icon }) => {
        const on = v === value;
        return (
          <button key={v} type="button" role="radio" aria-checked={on} aria-label={name} title={name} onClick={() => onChange(v)} className={`chip gap-1.5 max-lg:px-3 max-sm:px-2 ${on ? 'chip-on' : ''}`}>
            <Icon size={16} />
            <span className={on ? '' : 'max-lg:hidden'}>{name}</span>
          </button>
        );
      })}
    </div>
  );
}
