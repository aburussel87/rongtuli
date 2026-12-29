'use client';
import { usePathname } from 'next/navigation';
import { Skeleton, type Shape } from '@/components/skeleton';

/** What each page is made of, the most exact address first. An address ending in "/" also stands for all below it. */
const PAGES: [string, ...Shape[]][] = [
  ['/explore', 'header', 'chips', 'cards'],
  ['/jobs/new', 'header', 'form'],
  ['/jobs/', 'detail'],
  ['/jobs', 'header', 'jobs'],
  ['/following', 'header', 'tiles'],
  ['/saved', 'header', 'cards'],
  ['/cart', 'header', 'basket'],
  ['/orders/', 'detail'],
  ['/orders', 'header', 'rows'],
  ['/commissions/', 'detail'],
  ['/commissions', 'header', 'tabs', 'rows'],
  ['/commission/', 'form'],
  ['/messages', 'messenger'],
  ['/messages/', 'messenger'],
  // The studio's header and tabs stay: see features/studio/studio-shell.tsx.
  ['/studio/orders/', 'detail'],
  ['/studio/orders', 'title', 'tabs', 'table'],
  ['/studio/artworks', 'title', 'tabs', 'tiles'],
  ['/studio/commissions', 'title', 'tabs', 'rows'],
  ['/studio/payouts', 'title', 'stats', 'table'],
  ['/studio/promote', 'title', 'order'],
  ['/studio/plan', 'title', 'panels'],
  ['/studio', 'title', 'stats', 'panels'],
  ['/art/', 'art'],
  ['/@', 'profile'],
  ['/artists/', 'profile'],
  ['/settings', 'header', 'panels'],
  ['/notifications', 'header', 'rows'],
  ['/receipts/', 'sheet'],
  ['/receipts', 'header', 'rows'],
  ['/disputes/', 'detail'],
  ['/upload/sent/', 'sheet'],
  ['/upload', 'header', 'question'],
  ['/checkout/success', 'sheet'],
  ['/checkout', 'order'],
  ['/login', 'entry'],
  ['/signup', 'entry'],
  ['/welcome', 'entry'],
];

const shapesOf = (path: string): Shape[] => {
  if (path === '/') return ['posts'];
  const [, ...shapes] = PAGES.find(([at]) => path === at || (/[/@]$/.test(at) && path.startsWith(at))) ?? ['', 'header', 'text'];
  return shapes as Shape[];
};

/** While a whole page is loading. */
export function PageSkeleton() {
  const path = usePathname();
  const shapes = shapesOf(path);
  return <Skeleton of={shapes} bleed={shapes[0] === 'profile'} className={path === '/' ? 'mx-auto max-w-[680px] lg:mx-0' : ''} />;
}
