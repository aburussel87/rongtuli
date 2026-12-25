'use client';
import { useQuery } from '@tanstack/react-query';
import { get } from './api';
import type { Pricing } from './pricing';

/** The current prices and deadlines. Undefined for the moment they load. */
export const usePricing = () => useQuery({ queryKey: ['pricing'], queryFn: () => get<Pricing>('/pricing'), staleTime: 60_000 }).data;
