import { Bell, Box, Briefcase, Brush, Clock, Coins, Flag, Gear, Home, Images, Megaphone, Shield, Star, Tag, User, Users, Wallet } from '@/components/icons';
import { can, isSuperAdmin, type Permission, type Staff } from '@/lib/auth';
import { sectionPaint, type Section } from '@/lib/theme';
import type { NavItem } from './nav-list';

export type NavLink = Omit<NavItem, 'count'> & {
  /** Needed permission; 'super' = super admins only; none = every staff member. */
  need?: Permission | 'super';
  /** The dashboard number shown beside it. */
  count?: 'openReports' | 'openDisputes' | 'adsToReview' | 'artToCheck';
};

export const NAV_LINKS: NavLink[] = [
  { href: '/', label: 'Dashboard', Icon: Home, paint: sectionPaint('feed') },
  { href: '/reports', label: 'Reports', Icon: Flag, paint: sectionPaint('explore'), need: 'reports', count: 'openReports', apart: true },
  { href: '/disputes', label: 'Cases', Icon: Shield, paint: sectionPaint('messages'), need: 'disputes', count: 'openDisputes' },
  { href: '/promotions', label: 'Promotions', Icon: Megaphone, paint: sectionPaint('explore'), need: 'promotions', count: 'adsToReview' },
  { href: '/users', label: 'Members', Icon: User, paint: sectionPaint('following'), need: 'members', apart: true },
  { href: '/artworks', label: 'Artworks', Icon: Images, paint: sectionPaint('saved'), need: 'artworks', count: 'artToCheck' },
  { href: '/jobs', label: 'Jobs', Icon: Briefcase, paint: sectionPaint('jobs'), need: 'jobs' },
  { href: '/orders', label: 'Orders', Icon: Box, paint: sectionPaint('orders'), need: 'orders', apart: true },
  { href: '/commissions', label: 'Commissions', Icon: Brush, paint: sectionPaint('commissions'), need: 'commissions' },
  { href: '/payouts', label: 'Payouts', Icon: Wallet, paint: sectionPaint('cart'), need: 'payouts' },
  { href: '/prices', label: 'Prices', Icon: Coins, paint: sectionPaint('cart'), need: 'pricing', apart: true },
  { href: '/plans', label: 'Artist plans', Icon: Star, paint: sectionPaint('following'), need: 'pricing' },
  { href: '/discounts', label: 'Discount codes', Icon: Tag, paint: sectionPaint('saved'), need: 'discounts' },
  { href: '/settings', label: 'Announcement', Icon: Bell, paint: sectionPaint('studio'), need: 'settings', apart: true },
  { href: '/staff', label: 'Staff', Icon: Users, paint: sectionPaint('studio'), need: 'super' },
  { href: '/audit', label: 'Audit log', Icon: Clock, paint: sectionPaint('studio'), need: 'audit' },
];

/** The section a page belongs to, if it is one of the navbar's. */
export const sectionOf = (pathname: string): NavLink | undefined =>
  pathname === '/profile' ? PROFILE : NAV_LINKS.find(({ href }) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`)));

/** Opened from the photo in the corner, so not in the navbar. */
const PROFILE: NavLink = { href: '/profile', label: 'Your profile', Icon: Gear, paint: sectionPaint('feed') };

export const mayOpen = ({ need }: NavLink, me: Staff) => !need || (need === 'super' ? isSuperAdmin(me) : can(me, need));

/** Every page of the panel sits in one full box. */
export const isBoxed = (_pathname: string) => true;

/** The site's ten section colours, shared out among the panel's pages. */
export const SECTION_LABELS: Record<Section, string> = {
  feed: 'Dashboard',
  explore: 'Reports, promotions',
  messages: 'Cases',
  following: 'Members, plans',
  saved: 'Artworks, discounts',
  jobs: 'Jobs',
  orders: 'Orders',
  commissions: 'Commissions',
  cart: 'Payouts, prices',
  studio: 'Staff, audit log',
};
