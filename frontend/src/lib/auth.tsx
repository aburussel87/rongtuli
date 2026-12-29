'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useSyncExternalStore } from 'react';
import { forgetKeys } from '@/features/keys/device-store';
import { ApiError, get, post } from './api';
import { forgetPushDevice } from './push';
import type { Me } from './types';

const never = () => () => {};
/**
 * False on the server and while the browser takes over its HTML. The header can know who is signed
 * in before a page below it has woken up, and that page must first match what the server sent.
 */
const useAwake = () => useSyncExternalStore(never, () => true, () => false);

/** The signed-in member, or null. One shared query so every component agrees. */
export function useMe() {
  const query = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await get<Me>('/auth/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
  const awake = useAwake();
  return { me: (awake && query.data) || null, loading: !awake || query.isLoading };
}

export function useLogout() {
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(async () => {
    await forgetPushDevice();
    await post('/auth/logout');
    await forgetKeys();
    // Say "signed out" first, then drop everything else. Clearing the whole cache would also drop
    // the query the header is watching, leaving it blank (no avatar, no "Log in") until a reload.
    qc.setQueryData(['me'], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    router.push('/');
  }, [qc, router]);
}

/** Sends anonymous visitors to the login page, then back here afterwards. */
export function useRequireLogin() {
  const { me, loading } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (action?: () => void) => {
      if (loading) return false;
      if (!me) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return false;
      }
      action?.();
      return true;
    },
    [loading, me, pathname, router],
  );
}
