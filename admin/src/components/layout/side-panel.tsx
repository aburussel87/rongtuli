/* Copied from frontend/src/components/layout/side-panel.tsx by scripts/sync-shared.ts. Edit it there. */
import type { ReactNode } from 'react';

/** Laptops: the navbar, always on screen. Phones open the same links from the header's menu button. */
export const SidePanel = ({ children }: { children: ReactNode }) => (
  <aside className="hidden w-[228px] shrink-0 lg:block">
    <div className="card no-scrollbar sticky top-22 flex h-(--panel-h) flex-col gap-4 overflow-y-auto p-2.5 ring-1 ring-line">{children}</div>
  </aside>
);
