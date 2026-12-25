'use client';
import { useQuery } from '@tanstack/react-query';
import { get, post, qs } from '@/lib/api';
import type { Placement } from './types';

const NONE: Placement[] = [];

/** Paid placements for a page. They stay the same while the page is open, so nothing jumps around. */
export function usePlacements(placement: 'feed' | 'explore' | 'jobs', filter: { q?: string; category?: string } = {}, enabled = true): Placement[] {
  const { q, category } = filter;
  const { data } = useQuery({
    queryKey: ['placements', placement, q ?? '', category ?? ''],
    queryFn: () => get<Placement[]>(`/promotions${qs({ placement, q, category })}`),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled,
  });
  return enabled && data ? data : NONE;
}

/** Counted for the owner's own figures. Nothing waits for it, and nothing breaks without it. */
export const countClick = (id: string) => void post(`/promotions/${id}/click`).catch(() => {});
