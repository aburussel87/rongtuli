'use client';
import { useQuery } from '@tanstack/react-query';
import { get } from './api';
import { useLive } from './live';

export interface Dashboard {
  users: number;
  newUsers30d: number;
  artists: number;
  publishedArtworks: number;
  orders30d: number;
  gmv30dCents: number;
  revenue30d: Revenue;
  /** Paid by buyers and not yet released to artists. */
  heldCents: number;
  openJobs: number;
  adsToReview: number;
  /** Uploads waiting for a check by us. */
  artToCheck: number;
  openReports: number;
  openDisputes: number;
  activeCommissions: number;
  pendingPayouts: { count: number; amountCents: number };
  recentReports: { id: string; targetLabel: string; reason: string; createdAt: string }[];
  recentOrders: {
    id: string;
    number: number;
    status: string;
    totalCents: number;
    createdAt: string;
    buyer: { username: string } | null;
    seller: { username: string } | null;
    items: { artworkTitle: string; listingName: string }[];
    transfer: { status: string } | null;
  }[];
}

/** What Tulio earned in the last 30 days, by source. */
export interface Revenue {
  plansCents: number;
  promotionsCents: number;
  protectCents: number;
  creditsCents: number;
}

/** The dashboard's numbers. Four of them also show in the navbar. */
export function useDashboard() {
  const live = useLive();
  return useQuery({ queryKey: ['dashboard'], queryFn: () => get<Dashboard>('/admin/dashboard'), refetchInterval: live ? false : 60_000 });
}
