export interface Plan {
  status: 'FREE' | 'ACTIVE' | 'GRACE' | 'BASIC';
  until: string | null;
  dueAt: string | null;
  cancelled: boolean;
  /** Free days from Tulio I still have. `from`: when they start, or null while they run. */
  gift?: { from: string | null; until: string; daysLeft: number } | null;
  monthlyCents: number;
  /** A higher price to cross out. 0: none. */
  compareCents?: number;
  graceDays: number;
  canPay: boolean;
  /** How many artworks the free plan has room for, how many I have, and how many are hidden because of it. */
  freeArtworks: number;
  artworks: number;
  hidden: number;
  /** I can still choose which ones stay. */
  canChoose: boolean;
  payments: { id: string; amountCents: number; periodStart: string; periodEnd: string; createdAt: string }[];
}

export interface Credits {
  balance: number;
  packs: { id: string; credits: number; priceCents: number; compareCents?: number }[];
  entries: {
    id: string;
    delta: number;
    reason: 'PURCHASE' | 'APPLICATION' | 'RETURN' | 'GRANT';
    amountCents: number;
    note: string | null;
    createdAt: string;
    job: { id: string; title: string } | null;
  }[];
}
