'use client';
import { useQuery } from '@tanstack/react-query';
import { get } from './api';
import { untilNextChange, withDefaults, type Pricing } from './pricing';

const HOUR = 3_600_000;

/** The current prices and deadlines. Undefined for the moment they load. Changes live when staff save new ones (lib/live.tsx), and loads again the moment the free period starts or ends. */
export const usePricing = () =>
  useQuery({
    queryKey: ['pricing'],
    queryFn: async () => withDefaults(await get<Partial<Pricing>>('/pricing')),
    staleTime: 60_000,
    refetchInterval: ({ state }) => {
      const ms = state.data && untilNextChange(state.data);
      return ms ? Math.min(ms + 500, HOUR) : false;
    },
  }).data;
