'use client';
import { usePathname } from 'next/navigation';
import { useStaff } from '@/lib/auth';
import { useDashboard } from '@/lib/use-dashboard';
import { mayOpen, NAV_LINKS, sectionOf } from './nav-links';
import { NavList } from './nav-list';

/** The panel's main links: only those this staff member may open. */
export function SideNav({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const { me } = useStaff();
  const numbers = useDashboard().data;
  if (!me) return null;
  const items = NAV_LINKS.filter((l) => mayOpen(l, me)).map(({ need: _need, count, ...link }) => ({ ...link, count: count && numbers?.[count] }));
  return <NavList dense label="Admin" items={items} current={sectionOf(usePathname())} onNavigate={onNavigate} className={className} />;
}
