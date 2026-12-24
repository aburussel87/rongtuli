'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/ui';
import { useLogout, useMe } from '@/lib/auth';

/** Profile, settings and log out only: everything else is in the left navbar. */
export function UserMenu() {
  const { me } = useMe();
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  if (!me) return null;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="relative rounded-full" aria-label="Account menu">
        <Avatar name={me.displayName} username={me.username} url={me.avatarUrl} size={36} />
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 top-12 z-50 w-60 p-2">
          <div className="px-3 py-2">
            <p className="truncate font-bold">{me.displayName}</p>
            <p className="truncate text-xs text-muted">@{me.username}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          <Link href={`/@${me.username}`} role="menuitem" className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-surface-2">
            My profile
          </Link>
          <Link href="/settings" role="menuitem" className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-surface-2">
            Settings
          </Link>
          <button onClick={logout} role="menuitem" className="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-bad hover:bg-bad-soft">
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
