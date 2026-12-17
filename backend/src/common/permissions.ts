/**
 * What a staff account may do in the admin panel. Super admins have every permission, plus staff
 * management, which is never a grantable permission. The dashboard is open to all staff.
 */
export const PERMISSIONS = {
  reports: 'Review reports and hide comments',
  members: 'View members, warn and suspend them',
  'members.ban': 'Ban members',
  artworks: 'Remove and restore artworks',
  commissions: 'View commissions and their files',
  disputes: 'View order disputes',
  'disputes.decide': 'Decide disputes (refund or release)',
  orders: 'View orders and mark them delivered',
  'orders.refund': 'Refund orders',
  payouts: 'View and release artist payouts',
  discounts: 'Manage discount codes',
  settings: 'Change site settings (fees, announcements)',
  audit: 'Read the audit log',
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

/** What every new staff account starts with. Super admins can change it per person. */
export const DEFAULT_STAFF_PERMISSIONS: Permission[] = ['reports', 'members', 'artworks', 'commissions', 'disputes', 'orders'];

/** A permission that needs another to be useful brings it along. */
const IMPLIES: Partial<Record<Permission, Permission>> = {
  'members.ban': 'members',
  'disputes.decide': 'disputes',
  'orders.refund': 'orders',
};

export function normalizePermissions(list: readonly string[]): Permission[] {
  const set = new Set(list.filter((p): p is Permission => p in PERMISSIONS));
  for (const p of [...set]) {
    const needs = IMPLIES[p];
    if (needs) set.add(needs);
  }
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}
