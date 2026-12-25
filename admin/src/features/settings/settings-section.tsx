/* Copied from frontend/src/features/settings/settings-section.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import type { ReactNode } from 'react';

export function SettingsSection({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="card scroll-mt-24 p-5 sm:p-6">
      <h2 className="h2 mb-4">{title}</h2>
      {children}
    </section>
  );
}
