import type { OrderStatus, Person } from '@/lib/types';

export interface StudioSummary {
  earnedThisMonthCents: number;
  pendingPayoutCents: number;
  /** Paid by buyers and held until they confirm. */
  heldCents: number;
  ordersToShip: number;
  newCommissionRequests: number;
  profileViews30d: number;
  recentOrders: {
    id: string;
    number: number;
    status: OrderStatus;
    totalCents: number;
    createdAt: string;
    buyer: Person | null;
    items: { artworkTitle: string; listingName: string; type: string; quantity: number }[];
    transfer: { status: string } | null;
  }[];
  commissionRequests: {
    id: string;
    title: string;
    status: string;
    startingPriceCents: number;
    budgetCents: number | null;
    intendedUse: string;
    createdAt: string;
    buyer: Person | null;
  }[];
  commissions: { open: boolean; inProgress: number; slots: number; slotsOpen: number };
  adultConfirmed: boolean;
  artworks: Record<string, number>;
}
