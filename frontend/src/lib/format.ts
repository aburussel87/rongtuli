/** "$340" for whole dollars, "$12.50" otherwise. */
export function money(cents: number | null | undefined, opts: { exact?: boolean } = {}): string {
  if (cents === null || cents === undefined) return '—';
  const exact = opts.exact || cents % 100 !== 0;
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: exact ? 2 : 0,
    maximumFractionDigits: exact ? 2 : 0,
  })}`;
}

export const dollarsToCents = (value: string): number | undefined => {
  const n = Number(value.replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && value.trim() !== '' ? Math.round(n * 100) : undefined;
};

export function timeAgo(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const s = Math.max(1, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const date = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

export const compact = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k` : String(n);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || '?';

export const CATEGORY_LABEL: Record<string, string> = {
  PAINTING: 'Painting',
  ILLUSTRATION: 'Illustration',
  PIXEL_ART: 'Pixel art',
  PRINTMAKING: 'Printmaking',
  DRAWING: 'Drawing',
  PHOTOGRAPHY: 'Photography',
  SCULPTURE: 'Sculpture',
  OTHER: 'Other',
};

export const LICENCE_LABEL: Record<string, string> = {
  PERSONAL: 'Personal use only',
  COMMERCIAL_ON_REQUEST: "Personal use. Commercial use needs the artist's OK.",
  COMMERCIAL: 'Personal and commercial use',
};

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PAID: 'To ship',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  COMPLETED: 'Confirmed',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

export const BUYER_ORDER_STATUS: Record<string, string> = {
  PAID: 'Paid · preparing',
  SHIPPED: 'On its way',
  DELIVERED: 'Confirm delivery',
  COMPLETED: 'Confirmed',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

export const listingLabel = (l: { type: string; name: string; editionSize: number | null }) =>
  l.type === 'ORIGINAL' ? 'Original' : l.type === 'DIGITAL' ? 'Digital download' : `Print${l.editionSize ? `, edition of ${l.editionSize}` : ''}`;

/** Commission status wording differs by side: the buyer waits, the artist acts. */
export const COMMISSION_STATUS: Record<string, { buyer: string; artist: string; tone: string }> = {
  REQUESTED: { buyer: 'Waiting for quote', artist: 'Reply needed', tone: 'bg-warn-soft text-warn' },
  QUOTED: { buyer: 'Quote ready', artist: 'Quote sent', tone: 'bg-primary-soft text-primary' },
  DECLINED: { buyer: 'Declined', artist: 'Declined', tone: 'bg-surface-2 text-muted' },
  ACCEPTED: { buyer: 'Paid and held', artist: 'Start sketching', tone: 'bg-primary-soft text-primary' },
  IN_PROGRESS: { buyer: 'Sketching', artist: 'Sketch due', tone: 'bg-primary-soft text-primary' },
  SKETCH_REVIEW: { buyer: 'Review sketch', artist: 'Sketch sent', tone: 'bg-warn-soft text-warn' },
  COLOUR_PASS: { buyer: 'Colour pass', artist: 'Final due', tone: 'bg-primary-soft text-primary' },
  FINAL_PREVIEW: { buyer: 'Confirm the piece', artist: 'Waiting for buyer', tone: 'bg-warn-soft text-warn' },
  COMPLETED: { buyer: 'Completed', artist: 'Completed', tone: 'bg-good-soft text-good' },
  CANCELLED: { buyer: 'Cancelled', artist: 'Cancelled', tone: 'bg-surface-2 text-muted' },
  DISPUTED: { buyer: 'Case open', artist: 'Case open', tone: 'bg-bad-soft text-bad' },
};
