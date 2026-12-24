'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brush, Compass, Home, Studio, Upload } from '@/components/icons';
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
