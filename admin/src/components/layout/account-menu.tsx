/* Copied from frontend/src/components/layout/account-menu.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/ui';

interface Account {
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

/** The photo in the top right corner, with a short menu under it that ends in logging out. */
export function AccountMenu({ me, links, onLogout }: { me: Account; links: { href: string; label: string; outside?: boolean }[]; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="relative block rounded-full" aria-label="Account menu">
        <Avatar name={me.displayName} username={me.username} url={me.avatarUrl} size={36} />
      </button>
      {open && (
        <div role="menu" className="card animate-[rise_0.2s_ease-out] absolute right-0 top-12 z-50 w-60 p-2">
          <div className="px-3 py-2">
            <p className="truncate font-bold">{me.displayName}</p>
            <p className="truncate text-xs text-muted">@{me.username}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          {links.map(({ href, label, outside }) => (
            <Link
              key={href}
              href={href}
              role="menuitem"
              onClick={() => setOpen(false)}
              {...(outside ? { target: '_blank', rel: 'noreferrer' } : {})}
              className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-surface-2"
            >
              {label}
            </Link>
          ))}
          <button onClick={onLogout} role="menuitem" className="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-bad hover:bg-bad-soft">
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
