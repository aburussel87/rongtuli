import type { Place } from '@/features/address/types';
import type { ListingType } from '@/lib/types';

export interface Fees {
  protectCents: number;
  paymentCents: number;
  /** The buyer's part of the two above, in the total. The rest comes out of the seller's money. */
  buyerCents: number;
  buyerProtectCents: number;
  buyerPaymentCents: number;
  sellerCents: number;
}

export interface Quote {
  items: {
    listingId: string;
    quantity: number;
    type: ListingType;
    name: string;
    priceCents: number;
    shippingCents: number;
    returnDays: number | null;
    /** One owner: the seller hands it over after payment. */
    ownership?: boolean;
    artwork: { id: string; slug: string; title: string; imageUrl: string | null };
    artist: { username: string; displayName: string };
  }[];
  sellers: {
    /** Tells apart two orders from the same seller. */
    key?: string;
    sellerId: string;
    sellerName: string;
    totalCents: number;
    fees: Fees;
    /** The fees without a free period or lower prices. */
    usualFees?: Fees;
  }[];
  discount: { code: string; percentOff: number } | null;
  needsShipping: boolean;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  /** Fees the buyer pays on top. */
  feeCents: number;
  totalCents: number;
}

export interface ShippingAddress {
  name: string;
  place: Place | null;
}
