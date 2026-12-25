export interface Plan {
  status: 'FREE' | 'ACTIVE' | 'GRACE' | 'PAUSED';
  until: string | null;
  dueAt: string | null;
  cancelled: boolean;
  monthlyCents: number;
  graceDays: number;
  canPay: boolean;
  payments: { id: string; amountCents: number; periodStart: string; periodEnd: string; createdAt: string }[];
}

export interface Credits {
  balance: number;
  packs: { id: string; credits: number; priceCents: number }[];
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
