'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMe } from '@/lib/auth';
import { useCounts } from '@/lib/use-counts';

const PUBLIC = ['/', '/explore'];

/** The site's main links. Used by the laptop sidebar and the phone drawer. */
export function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const counts = useCounts();
  const { me } = useMe();
  const items: [string, string, number?][] = [
    ['/', 'Feed'],
    ['/explore', 'Explore'],
    ['/following', 'Following'],
    ['/saved', 'Saved'],
    ['/cart', 'Cart', counts?.cart],
    ['/orders', 'My orders'],
    ['/commissions', 'My commissions'],
    ['/messages', 'Messages', counts?.messages],
    ['/studio', 'Seller studio'],
  ];
  return (
    <nav aria-label="Main" className="space-y-1">
      {items.map(([href, label, n]) => {
        const on = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={me || PUBLIC.includes(href) ? href : `/login?next=${href}`}
            onClick={onNavigate}
            aria-current={on ? 'page' : undefined}
            className={`flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-medium ${
              on ? 'bg-primary-soft font-semibold text-primary' : 'text-ink hover:bg-surface-2'
            }`}
          >
            {label}
            {!!n && <span className="rounded-full bg-[#e5542d] px-1.5 text-[11px] font-bold text-white">{n}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
