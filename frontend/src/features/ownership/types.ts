import type { Offer, OwnershipRecord, TransferFacts } from '@/lib/vault/transfer';
import type { Person, TransferStatus } from '@/lib/types';

export interface Transfer {
  id: string;
  status: TransferStatus;
  originalId: string;
  artwork: { id: string; slug: string | null; title: string };
  /** `code`: "T2612290001", or "#18" for a commission. */
  order: { id: string; code: string };
  from: { id: string; username: string; displayName: string } | null;
  to: Person | null;
  /** The buyer's public keys. Null until they made them. */
  toKeys: { publicX: string; publicEd: string } | null;
  sendAgain: boolean;
  /** Why it can't change hands right now. */
  problem: string | null;
  size: number;
  records: OwnershipRecord[];
  /** Only for the buyer. */
  offer: Offer | null;
}
export const factsOfTransfer = (t: Transfer): TransferFacts => ({ originalId: t.originalId, artworkId: t.artwork.id, orderId: t.order.id, records: t.records });

export interface OwnershipRequest {
  id: string;
  status: 'OPEN' | 'PRICED' | 'DECLINED' | 'WITHDRAWN' | 'PAID';
  side: 'buyer' | 'owner';
  buyer: Person;
  artwork: { id: string; slug: string | null; title: string; imageUrl: string | null };
  available: boolean;
  priceCents: number | null;
  /** What the buyer pays for; null when it can't be bought. */
  listingId: string | null;
  order: { id: string; code: string } | null;
}
