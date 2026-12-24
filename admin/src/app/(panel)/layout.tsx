'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { Close } from '@/components/icons';
import { Avatar, PageLoader } from '@/components/ui';
import { get } from '@/lib/api';
import { can, isSuperAdmin, ROLE_LABEL, useLogout, useStaff, type Permission, type Staff } from '@/lib/auth';
import { SITE_URL } from '@/lib/format';
import { useLive } from '@/lib/live';
import { NotifyMe } from '@/components/notify-me';

interface NavItem {
  href: string;
  label: string;
  /** Needed permission; 'super' = super admins only; none = every staff member. */
  need?: Permission | 'super';
  badge?: 'reports' | 'disputes';
}
const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Overview', items: [{ href: '/', label: 'Dashboard' }] },
  {
    group: 'Moderation',
    items: [
      { href: '/reports', label: 'Reports', need: 'reports', badge: 'reports' },
      { href: '/users', label: 'Members', need: 'members' },
      { href: '/artworks', label: 'Artworks', need: 'artworks' },
    ],
  },
  {
    group: 'Commerce',
    items: [
      { href: '/disputes', label: 'Disputes', need: 'disputes', badge: 'disputes' },
      { href: '/orders', label: 'Orders', need: 'orders' },
      { href: '/commissions', label: 'Commissions', need: 'commissions' },
      { href: '/payouts', label: 'Payouts', need: 'payouts' },
      { href: '/discounts', label: 'Discount codes', need: 'discounts' },
    ],
  },
  {
    group: 'System',
    items: [
      { href: '/settings', label: 'Settings', need: 'settings' },
      { href: '/staff', label: 'Staff', need: 'super' },
      { href: '/audit', label: 'Audit log', need: 'audit' },
    ],
  },
];

const mayOpen = (item: NavItem, me: Staff) =>
  !item.need || (item.need === 'super' ? isSuperAdmin(me) : can(me, item.need));

const allowedFor = (path: string, me: Staff) => {
  const item = NAV.flatMap((g) => g.items)
    .filter((i) => i.href !== '/')
    .find((i) => path === i.href || path.startsWith(`${i.href}/`));
  return !item || mayOpen(item, me);
};

function Sidebar({ me, onNavigate }: { me: Staff; onNavigate?: () => void }) {
  const pathname = usePathname();
  const live = useLive();
  const counts = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => get<{ openReports: number; openDisputes: number }>('/admin/dashboard'),
    refetchInterval: live ? false : 60_000,
  }).data;
  return (
    <nav aria-label="Admin" className="space-y-5">
      {NAV.map((g) => {
        const items = g.items.filter((i) => mayOpen(i, me));
        if (!items.length) return null;
        return (
          <div key={g.group}>
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-widest text-white/40">{g.group}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const active = i.href === '/' ? pathname === '/' : pathname === i.href || pathname.startsWith(`${i.href}/`);
                const n = i.badge === 'reports' ? counts?.openReports : i.badge === 'disputes' ? counts?.openDisputes : undefined;
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition ${active ? 'bg-white text-ink' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}
                    >
                      {i.label}
                      {!!n && <span className="rounded-full bg-[#f3c24a] px-2 text-xs font-bold text-ink">{n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export default function PanelLayout({ children }: { children: ReactNode }) {
  const { me, loading } = useStaff();
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  const live = useLive();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    // A temporary password must be replaced before anything else.
    else if (me?.mustChangePassword) router.replace(`/change-password?next=${encodeURIComponent(pathname)}`);
  }, [loading, me, router, pathname]);
  useEffect(() => setOpen(false), [pathname]);
  if (!me || me.mustChangePassword) return <PageLoader />;

  const brand = (
    <div className="mb-6 flex items-center justify-between px-3">
      <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-white">
        <BrandMark size={28} />
        tulio <span className="text-xs font-semibold text-white/50">admin</span>
      </Link>
    </div>
  );
  const account = (
    <div className="mt-6 rounded-2xl bg-white/5 p-3 text-white">
      <Link href="/profile" className="-m-1 flex items-center gap-2 rounded-xl p-1 hover:bg-white/10" title="Your profile and devices">
        <Avatar name={me.displayName} username={me.username} url={me.avatarUrl} size={32} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{me.displayName}</p>
          <p className="text-xs text-white/50">{ROLE_LABEL[me.role]} · View profile</p>
        </div>
      </Link>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-white/60">
          <span className={`h-2 w-2 rounded-full ${live ? 'bg-[#4ade80]' : 'bg-white/30'}`} />
          {live ? 'Live' : 'Offline'}
        </span>
        <button className="font-semibold text-white/80 hover:text-white" onClick={() => void logout()}>
          Sign out
        </button>
      </div>
      <NotifyMe me={me} />
      <a href={SITE_URL} target="_blank" rel="noreferrer" className="mt-2 block text-xs text-white/60 hover:text-white">
        Open public site ↗
      </a>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto bg-ink p-4 lg:block">
        {brand}
        <Sidebar me={me} />
        {account}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-ink px-4 text-white lg:hidden">
        <button className="-ml-2 rounded-lg p-2" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
          <BrandMark size={24} />
          tulio <span className="text-xs font-semibold text-white/50">admin</span>
        </Link>
        <span className="flex items-center gap-3">
          <NotifyMe me={me} compact />
          <span className={`h-2.5 w-2.5 rounded-full ${live ? 'bg-[#4ade80]' : 'bg-white/30'}`} aria-label={live ? 'Live' : 'Offline'} />
        </span>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[min(300px,85vw)] overflow-y-auto bg-ink p-4">
            <button className="absolute right-3 top-3 rounded-lg p-2 text-white" aria-label="Close menu" onClick={() => setOpen(false)}>
              <Close />
            </button>
            {brand}
            <Sidebar me={me} onNavigate={() => setOpen(false)} />
            {account}
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        {allowedFor(pathname, me) ? (
          children
        ) : (
          <div className="card mx-auto mt-10 max-w-md p-8 text-center">
            <h1 className="h2">You don't have access to this page</h1>
            <p className="mt-2 text-sm text-muted">Ask a super admin to give you access if you need it.</p>
            <Link href="/" className="btn btn-primary mt-5">
              Back to dashboard
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
