'use client';
import { usePathname } from 'next/navigation';
import { useMe } from '@/lib/auth';
import { useCounts } from '@/lib/use-counts';
import { NAV_LINKS, sectionOf } from './nav-links';
import { NavList } from './nav-list';

/** The site's main links. Used by the laptop sidebar and the phone drawer. */
export function SideNav({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const counts = useCounts();
  const { me } = useMe();
  const items = NAV_LINKS.map(({ open, count, ...link }) => ({ ...link, to: me || open ? undefined : `/login?next=${link.href}`, count: count && counts?.[count] }));
  return <NavList label="Main" items={items} current={sectionOf(usePathname())} onNavigate={onNavigate} className={className} />;
}
