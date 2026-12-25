export function money(cents: number | null | undefined, opts: { exact?: boolean } = {}): string {
  if (cents === null || cents === undefined) return '—';
  const exact = opts.exact || cents % 100 !== 0;
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: exact ? 2 : 0, maximumFractionDigits: exact ? 2 : 0 })}`;
}

export const dollarsToCents = (value: string): number | undefined => {
  const n = Number(value.replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && value.trim() !== '' ? Math.round(n * 100) : undefined;
};

export const date = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

export const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return date(iso);
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || '?';

/** "SKETCH_REVIEW" → "Sketch review" */
export const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const REASON_LABEL: Record<string, string> = {
  AI_GENERATED: 'AI-generated',
  STOLEN_ART: 'Stolen art',
  HARASSMENT: 'Harassment',
  SPAM: 'Spam',
  MATURE_UNMARKED: 'Mature, not marked',
  OFF_PLATFORM: 'Asked to pay outside Tulio',
  ILLEGAL: 'Illegal',
  OTHER: 'Other',
};

const TONE: Record<string, string> = {
  OPEN: 'bg-warn-soft text-warn',
  RESOLVED: 'bg-good-soft text-good',
  DISMISSED: 'bg-surface-2 text-muted',
  PAID: 'bg-warn-soft text-warn',
  SHIPPED: 'bg-primary-soft text-primary',
  DELIVERED: 'bg-good-soft text-good',
  COMPLETED: 'bg-good-soft text-good',
  CANCELLED: 'bg-surface-2 text-muted',
  REFUNDED: 'bg-surface-2 text-muted',
  PARTIAL_REFUND: 'bg-good-soft text-good',
  RELEASED: 'bg-primary-soft text-primary',
  PUBLISHED: 'bg-good-soft text-good',
  DRAFT: 'bg-surface-2 text-muted',
  REMOVED: 'bg-bad-soft text-bad',
  PENDING: 'bg-primary-soft text-primary',
  HELD: 'bg-warn-soft text-warn',
  DISPUTED: 'bg-bad-soft text-bad',
  REQUESTED: 'bg-warn-soft text-warn',
  DECLINED: 'bg-surface-2 text-muted',
  ACTIVE: 'bg-good-soft text-good',
  SUSPENDED: 'bg-warn-soft text-warn',
  CLOSED: 'bg-surface-2 text-muted',
  REVIEW: 'bg-warn-soft text-warn',
  REJECTED: 'bg-bad-soft text-bad',
  FILLED: 'bg-good-soft text-good',
  FREE: 'bg-primary-soft text-primary',
  GRACE: 'bg-warn-soft text-warn',
  PAUSED: 'bg-bad-soft text-bad',
};
export const tone = (s: string) => TONE[s] ?? 'bg-primary-soft text-primary';

export const memberState = (u: { isActive: boolean; suspendedUntil: string | null }) =>
  !u.isActive ? 'CLOSED' : u.suspendedUntil && new Date(u.suspendedUntil) > new Date() ? 'SUSPENDED' : 'ACTIVE';

/** Waiting to be shipped, held by Tulio, released once the buyer confirms. */
export const ORDER_STATUS_LABEL: Record<string, string> = {
  PAID: 'To ship',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  COMPLETED: 'Confirmed',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};
