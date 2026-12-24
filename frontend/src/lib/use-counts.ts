'use client';
import { useQuery } from '@tanstack/react-query';
import { get } from './api';
import { useMe } from './auth';
import { useLive } from './live';

/** Unread notifications, unread messages and cart size, for the badges. */
export function useCounts() {
  const { me } = useMe();
  const live = useLive();
  return useQuery({
    queryKey: ['counts'],
    queryFn: () => get<{ notifications: number; messages: number; cart: number }>('/notifications/counts'),
    enabled: !!me,
    // Poll only as a fallback while the live connection is down.
    refetchInterval: live ? false : 60_000,
  }).data;
}
