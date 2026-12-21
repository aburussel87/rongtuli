'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { ApiError, get, post } from './api';
import { forgetPushDevice } from './push';

export type Role = 'USER' | 'STAFF' | 'SUPER_ADMIN';

/** Mirrors backend/src/common/permissions.ts. */
export type Permission =
  | 'reports'
  | 'members'
  | 'members.ban'
  | 'artworks'
  | 'commissions'
  | 'disputes'
  | 'disputes.decide'
  | 'orders'
  | 'orders.refund'
  | 'payouts'
  | 'discounts'
  | 'settings'
  | 'audit';

export interface Staff {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: Role;
  permissions: Permission[];
  mustChangePassword: boolean;
  avatarUrl: string | null;
}

export const isStaff = (r?: Role) => r === 'STAFF' || r === 'SUPER_ADMIN';
export const isSuperAdmin = (me?: Pick<Staff, 'role'> | null) => me?.role === 'SUPER_ADMIN';
/** Super admins can do everything; staff only what they've been given. */
export const can = (me: Pick<Staff, 'role' | 'permissions'> | null | undefined, p: Permission) =>
  !!me && (me.role === 'SUPER_ADMIN' || (me.role === 'STAFF' && me.permissions.includes(p)));

export const ROLE_LABEL: Record<Role, string> = { USER: 'Member', STAFF: 'Staff', SUPER_ADMIN: 'Super admin' };

/** The signed-in staff member, or null (also null for member accounts). */
export function useStaff() {
  const q = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await get<Staff>('/auth/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
  const me = q.data && isStaff(q.data.role) ? q.data : null;
  return { me, loading: q.isLoading, signedInNonStaff: !!q.data && !me };
}

export function useLogout() {
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(async () => {
    await forgetPushDevice();
    await post('/auth/logout').catch(() => undefined);
    // Say "signed out" first, then drop the rest; clearing everything would detach the screens
    // watching the signed-in staff member until a reload.
    qc.setQueryData(['me'], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    router.replace('/login');
  }, [qc, router]);
}
