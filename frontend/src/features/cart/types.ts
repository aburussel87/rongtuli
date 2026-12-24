import type { ListingType } from '@/lib/types';

export interface CartItem {
  id: string;
  quantity: number;
  listingId: string;
  type: ListingType;
  name: string;
  details: string | null;
  priceCents: number;
  shippingCents: number;
  remaining: number | null;
  available: boolean;
  problem: string | null;
  artwork: { id: string; slug: string; title: string; imageUrl: string | null };
  artist: { username: string; displayName: string };
}

export interface CartData {
  items: CartItem[];
  subtotalCents: number;
  shippingCents: number;
}
