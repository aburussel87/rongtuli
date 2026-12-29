import type { Person } from '@/lib/types';
import type { WorkForm } from '@/features/commissions/words';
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
    form: WorkForm;
    dueDate: string | null;
    deliveryDays: number;
    workDueDate: string | null;
    incompleteAt: string | null;
    handedInAt: string | null;
    shippedAt: string | null;
    carrier: string | null;
    trackingNumber: string | null;
    /** Each time the artist asked for more days, or the buyer gave them. */
    extensions: { id: string; days: number; reason: string | null; status: 'ASKED' | 'GRANTED' | 'REFUSED'; createdAt: string }[];
    paidAt: string | null;
    previewDeliveredAt: string | null;
    buyer: Person | null;
    artist: Person | null;
  } | null;
}
