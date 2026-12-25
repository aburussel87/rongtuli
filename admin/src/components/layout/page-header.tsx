/* Copied from frontend/src/components/layout/page-header.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { usePathname } from 'next/navigation';
import type { ComponentType, ReactNode } from 'react';
import { sectionOf } from './nav-links';

/** The top of a page's box: the section's icon in its paint, the title, a line about it and an action. */
export function PageHeader({ title, note, action, icon }: { title: ReactNode; note?: ReactNode; action?: ReactNode; icon?: ComponentType<{ size?: number }> }) {
  const Icon = icon ?? sectionOf(usePathname())?.Icon;
  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4 border-b border-line pb-5">
      <div className="flex min-w-0 flex-1 basis-60 items-center gap-3.5">
        {Icon && (
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-2xl bg-(--paint) text-white shadow-[0_10px_20px_-10px_var(--paint)] sm:size-12">
            <Icon size={22} />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="break-words font-display text-[1.375rem] font-extrabold leading-tight tracking-tight sm:text-[1.75rem]">{title}</h1>
          {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
        </div>
      </div>
      {action}
    </header>
  );
}
