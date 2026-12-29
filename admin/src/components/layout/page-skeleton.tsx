'use client';
import { usePathname } from 'next/navigation';
import { Skeleton, type Shape } from '@/components/skeleton';

/** What each page is made of, the most exact address first. An address ending in "/" stands for all below it. */
const PAGES: [string, ...Shape[]][] = [
  ['/', 'header', 'stats', 'stats', 'panels'],
  ['/reports/', 'detail'],
  ['/disputes/', 'detail'],
  ['/users/', 'detail'],
  ['/orders/', 'detail'],
  ['/artworks', 'header', 'tabs', 'tiles'],
  ['/promotions', 'header', 'tabs', 'rows'],
  ['/jobs', 'header', 'rows'],
  ['/prices', 'header', 'stats', 'panels'],
  ['/settings', 'header', 'form'],
  ['/profile', 'header', 'panels'],
  ['/login', 'entry'],
  ['/change-password', 'entry'],
];

/** While a whole page is loading. */
export function PageSkeleton() {
  const path = usePathname();
  const [, ...shapes] = PAGES.find(([at]) => path === at || (at.length > 1 && at.endsWith('/') && path.startsWith(at))) ?? ['', 'header', 'tabs', 'table'];
  return <Skeleton of={shapes as Shape[]} />;
}
