'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { get } from '@/lib/api';
import { useLogout, useMe } from '@/lib/auth';
import { useLive } from '@/lib/live';
import { Avatar } from './ui';
import { Bell, Brush, Cart, Compass, Home, Search, Studio, Upload } from './icons';
import { BrandMark } from './brand-mark';
import { NotifyMeButton } from './push-settings';

export function useCounts() {
  const { me } = useMe();
  const live = useLive();
  return useQuery({
    queryKey: ['counts'],
    queryFn: () => get<{ notifications: number; messages: number; cart: number }>('/notifications/counts'),
    enabled: !!me,
    // Poll only as a fallback while the live connection is down.
    refetchInterval: live ? false : 60_000,
  }).data;
}

export const Logo = ({ className = '' }: { className?: string }) => (
  <Link href="/" className={`flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink ${className}`} aria-label="Tulio home">
    <BrandMark size={30} />
    tulio
  </Link>
);

const NAV = [
  { href: '/', label: 'Feed' },
  { href: '/explore', label: 'Explore' },
  { href: '/commissions', label: 'Commissions' },
  { href: '/studio', label: 'Studio' },
];

function SearchBox({ className = '' }: { className?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  useEffect(() => setQ(params.get('q') ?? ''), [params]);
  return (
    <form
      role="search"
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/explore${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
      }}
    >
      <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search art, artists, tags"
        aria-label="Search art, artists, tags"
        className="field h-10 pl-10 text-sm"
      />
    </form>
  );
}

function Badge({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e5542d] px-1 text-[10px] font-bold text-white">
      {n > 9 ? '9+' : n}
    </span>
  );
}

function UserMenu() {
  const { me } = useMe();
  const logout = useLogout();
  const counts = useCounts();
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
  const items: [string, string, number?][] = [
    [`/@${me.username}`, 'My profile'],
    ['/messages', 'Messages', counts?.messages],
    ['/orders', 'My orders'],
    ['/commissions', 'My commissions'],
    ['/saved', 'Saved'],
    ['/studio', 'Seller studio'],
    ['/settings', 'Settings'],
  ];
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="relative rounded-full" aria-label="Account menu">
        <Avatar name={me.displayName} username={me.username} url={me.avatarUrl} size={36} />
        <Badge n={counts?.messages} />
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 top-12 z-50 w-60 p-2">
          <div className="px-3 py-2">
            <p className="truncate font-bold">{me.displayName}</p>
            <p className="truncate text-xs text-muted">@{me.username}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          {items.map(([href, label, n]) => (
            <Link key={href} href={href} role="menuitem" className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium hover:bg-surface-2">
              {label}
              {!!n && <span className="rounded-full bg-[#e5542d] px-1.5 text-[11px] font-bold text-white">{n}</span>}
            </Link>
          ))}
          <div className="my-1 h-px bg-line" />
          <button onClick={logout} role="menuitem" className="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-bad hover:bg-bad-soft">
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { me, loading } = useMe();
  const pathname = usePathname();
  const counts = useCounts();
  const active = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  return (
    <header className="sticky top-0 z-40 rounded-b-[1.75rem] bg-surface/95 shadow-[var(--shadow-soft)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
        <Logo className="shrink-0" />
        <Suspense fallback={<div className="hidden flex-1 md:block" />}>
          <SearchBox className="ml-2 hidden max-w-md flex-1 md:block" />
        </Suspense>
        <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${active(n.href) ? 'text-primary' : 'text-ink hover:text-primary'}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 lg:ml-2">
          <Link href="/explore" className="rounded-full p-2 text-ink hover:bg-surface-2 md:hidden" aria-label="Search">
            <Search />
          </Link>
          <NotifyMeButton />
          {me && (
            <>
              <Link href="/notifications" className="relative rounded-full p-2 text-ink hover:bg-surface-2" aria-label="Notifications">
                <Bell />
                <Badge n={counts?.notifications} />
              </Link>
              <Link href="/cart" className="relative rounded-full p-2 text-ink hover:bg-surface-2" aria-label="Cart">
                <Cart />
                <Badge n={counts?.cart} />
              </Link>
            </>
          )}
          <Link href={me ? '/upload' : '/login?next=/upload'} className="btn btn-primary btn-sm hidden sm:inline-flex">
            Upload
          </Link>
          {loading ? (
            <span className="h-9 w-9 rounded-full bg-surface-2" />
          ) : me ? (
            <UserMenu />
          ) : (
            <Link href="/login" className="btn btn-soft btn-sm">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/** Phone navigation: a bottom bar with the five main destinations. */
export function MobileNav() {
  const pathname = usePathname();
  const { me } = useMe();
  const items = [
    { href: '/', label: 'Feed', Icon: Home },
    { href: '/explore', label: 'Explore', Icon: Compass },
    { href: me ? '/upload' : '/login?next=/upload', label: 'Upload', Icon: Upload, primary: true },
    { href: '/commissions', label: 'Commissions', Icon: Brush },
    { href: '/studio', label: 'Studio', Icon: Studio },
  ];
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, label, Icon, primary }) => {
          const on = href === '/' ? pathname === '/' : pathname.startsWith(href.split('?')[0]);
          return (
            <Link key={label} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${on ? 'text-primary' : 'text-muted'}`}>
              <span className={primary ? 'flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-[var(--shadow-pop)]' : ''}>
                <Icon size={primary ? 18 : 22} />
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function FooterLinks({ className = '' }: { className?: string }) {
  const links = [
    ['/about', 'About'],
    ['/help', 'Help'],
    ['/legal/selling#fees', 'Seller fees'],
    ['/legal/licensing', 'Licensing'],
    ['/legal/terms', 'Terms'],
    ['/legal/privacy', 'Privacy'],
  ];
  return (
    <p className={`text-xs leading-relaxed text-muted ${className}`}>
      {links.map(([href, label], i) => (
        <span key={href}>
          <Link href={href} className="hover:text-ink">
            {label}
          </Link>
          {i < links.length - 1 && ' · '}
        </span>
      ))}
    </p>
  );
}
