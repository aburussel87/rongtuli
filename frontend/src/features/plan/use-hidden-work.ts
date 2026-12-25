'use client';
import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import { useMe } from '@/lib/auth';
import type { ArtworkCard, ArtworkDetail } from '@/lib/types';
import type { Plan } from './types';

/** True for my own published work that visitors can't see because my plan is not paid. Works not for sale stay visible. */
export function useHiddenWork(art: ArtworkCard | ArtworkDetail): boolean {
  const { me } = useMe();
  const forSale = 'listings' in art ? art.listings.some((l) => l.remaining === null || l.remaining > 0) : art.priceFromCents !== null;
  const couldBe = !!me && art.artist.id === me.id && art.status === 'PUBLISHED' && forSale;
  const plan = useQuery({ queryKey: ['plan'], queryFn: () => get<Plan>('/plan'), enabled: couldBe }).data;
  return couldBe && plan?.status === 'PAUSED';
}
