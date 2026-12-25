'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brush, Compass, Easel, Home, Upload } from '@/components/icons';
import { useSlidingMark } from '@/components/motion/use-sliding-mark';
import { useMe } from '@/lib/auth';

/** Phone navigation: a bottom bar with the five main destinations. */
export function MobileNav() {
  const pathname = usePathname();
  const { me } = useMe();
  const items = [
    { href: '/', label: 'Feed', Icon: Home },
    { href: '/explore', label: 'Explore', Icon: Compass },
    { href: me ? '/upload' : '/login?next=/upload', label: 'Upload', Icon: Upload, primary: true },
    { href: '/commissions', label: 'Commissions', Icon: Brush },
    { href: '/studio', label: 'Studio', Icon: Easel },
  ];
  const isOn = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href.split('?')[0]));
  const box = useSlidingMark<HTMLDivElement>(items.find((i) => isOn(i.href))?.label);
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div ref={box} className="relative mx-auto grid max-w-lg grid-cols-5">
        {/* A bar along the top edge that glides to the open page. */}
        <span aria-hidden className="mark after:absolute after:inset-x-5 after:-top-px after:h-[3px] after:rounded-b-full after:bg-primary" />
        {items.map(({ href, label, Icon, primary }) => {
          const on = isOn(href);
          return (
            <Link key={label} href={href} data-on={on || undefined} aria-current={on ? 'page' : undefined} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold transition active:scale-90 ${on ? 'text-primary' : 'text-muted'}`}>
              <span className={primary ? 'paint-pan flex h-8 w-8 items-center justify-center rounded-full text-white shadow-[var(--shadow-pop)]' : ''}>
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
