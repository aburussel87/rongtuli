import type { Person } from '@/lib/types';
import type { Dispute } from './types';

/** A case as staff see it: with addresses, dates and the chat. */
export interface StaffCase extends Omit<Dispute, 'order' | 'commission'> {
  decidedBy: Person | null;
  conversationId: string | null;
  order: {
    id: string;
    number: number;
    status: string;
    trackingNumber: string | null;
    carrier: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    buyer: Person | null;
    seller: Person | null;
    items: { id: string; artworkTitle: string; listingName: string; quantity: number }[];
  } | null;
  commission: {
    id: string;
    number: number;
    title: string;
    brief: string;
    quoteNote: string | null;
    dueDate: string | null;
    paidAt: string | null;
    previewDeliveredAt: string | null;
    buyer: Person | null;
    artist: Person | null;
  } | null;
}
