import type { ListingType } from '@/lib/types';

export interface Quote {
  items: {
    listingId: string;
    quantity: number;
    type: ListingType;
    name: string;
    priceCents: number;
    shippingCents: number;
    returnDays: number | null;
    artwork: { id: string; slug: string; title: string; imageUrl: string | null };
    artist: { username: string; displayName: string };
  }[];
  sellers: {
    sellerId: string;
    sellerName: string;
    totalCents: number;
    /** Part of these is paid by the buyer (`buyerCents`, in the total), the rest comes out of the seller's money. */
    fees: { protectCents: number; paymentCents: number; buyerCents: number; sellerCents: number };
  }[];
  discount: { code: string; percentOff: number } | null;
  needsShipping: boolean;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  /** Fees the buyer pays on top. */
  feeCents: number;
  /** What the fees would be outside the free period. */
  regularFeeCents: number;
  totalCents: number;
}

export interface ShippingAddress {
  name: string;
  street: string;
  city: string;
  postcode: string;
  country: string;
}
