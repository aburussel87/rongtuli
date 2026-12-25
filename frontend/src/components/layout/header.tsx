'use client';
import Link from 'next/link';
import { Suspense } from 'react';
import { Bell, Cart } from '@/components/icons';
import { NotifyMeButton } from '@/features/push/notify-me-button';
import { useMe } from '@/lib/auth';
import { useCounts } from '@/lib/use-counts';
import { CountBadge } from './count-badge';
import { Logo } from './logo';
import { NavDrawer } from './nav-drawer';
import { PhoneSearch } from './phone-search';
import { SearchBox } from './search-box';
import { UserMenu } from './user-menu';

export function Header() {
  const { me, loading } = useMe();
  const counts = useCounts();
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-page/80 backdrop-blur-xl max-[479px]:has-data-notify:[&_[data-wordmark]]:hidden">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
        <NavDrawer />
        <Logo className="shrink-0" />
        <Suspense fallback={<div className="hidden flex-1 md:block" />}>
          <SearchBox className="ml-2 hidden max-w-md flex-1 md:block" />
        </Suspense>
        <div className="ml-auto flex items-center gap-1.5 max-[389px]:gap-0.5 sm:gap-2">
          {/* While this shows on a phone it takes the wordmark's place, never the search button's. */}
          <NotifyMeButton />
          <Suspense>
            <PhoneSearch />
          </Suspense>
          {me && (
            <>
              <Link href="/notifications" className="relative rounded-full p-2 text-ink hover:bg-surface-2" aria-label="Notifications">
                <Bell />
                <CountBadge n={counts?.notifications} />
              </Link>
              <Link href="/cart" className="relative rounded-full p-2 text-ink hover:bg-surface-2" aria-label="Cart">
                <Cart />
                <CountBadge n={counts?.cart} />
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
