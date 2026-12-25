import { Bookmark, Box, Briefcase, Brush, Bubble, Cart, Compass, Easel, Home, Palette, Tag } from '@/components/icons';
import { sectionPaint, type Section } from '@/lib/theme';
import type { NavItem } from './nav-list';

export type NavLink = Omit<NavItem, 'count'> & {
  /** Works without logging in. */
  open?: boolean;
  count?: 'cart' | 'messages';
};

export const NAV_LINKS: NavLink[] = [
  { href: '/', label: 'Feed', Icon: Home, paint: sectionPaint('feed'), open: true },
  { href: '/explore', label: 'Explore', Icon: Compass, paint: sectionPaint('explore'), open: true },
  { href: '/jobs', label: 'Jobs', Icon: Briefcase, paint: sectionPaint('jobs'), open: true },
  { href: '/following', label: 'Following', Icon: Palette, paint: sectionPaint('following') },
  { href: '/saved', label: 'Saved', Icon: Bookmark, paint: sectionPaint('saved') },
  { href: '/cart', label: 'Cart', Icon: Cart, paint: sectionPaint('cart'), count: 'cart' },
  { href: '/orders', label: 'My orders', Icon: Box, paint: sectionPaint('orders') },
  { href: '/commissions', label: 'My commissions', Icon: Brush, paint: sectionPaint('commissions') },
  { href: '/messages', label: 'Messages', Icon: Bubble, paint: sectionPaint('messages'), count: 'messages' },
  { href: '/studio', label: 'Seller studio', Icon: Easel, paint: sectionPaint('studio') },
  { href: '/pricing', label: 'Pricing', Icon: Tag, paint: sectionPaint('studio'), open: true },
];

/** The section of the site a page belongs to, if it is one of the navbar's. */
export const sectionOf = (pathname: string) => NAV_LINKS.find(({ href }) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`)));

/** Pages normally sit in one full box. The feed and the chats bring their own. */
export const isBoxed = (pathname: string) => pathname !== '/' && !pathname.startsWith('/messages');

/** What each section colour is called in Settings. */
export const SECTION_LABELS: Record<Section, string> = {
  feed: 'Feed',
  explore: 'Explore',
  following: 'Following',
  saved: 'Saved',
  cart: 'Cart',
  orders: 'Orders',
  commissions: 'Commissions',
  jobs: 'Jobs',
  messages: 'Messages',
  studio: 'Studio',
};
