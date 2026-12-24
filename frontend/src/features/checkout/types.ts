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
  sellers: { sellerId: string; sellerName: string; totalCents: number }[];
  discount: { code: string; percentOff: number } | null;
  needsShipping: boolean;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
}

export interface ShippingAddress {
  name: string;
  street: string;
  city: string;
  postcode: string;
  country: string;
}
