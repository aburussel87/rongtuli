'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, patch, post } from '@/lib/api';

/** A place the account is signed in. */
export interface Device {
  id: string;
  device: { browser: string | null; os: string | null; type: 'phone' | 'tablet' | 'computer' };
  /** This browser. */
  current: boolean;
  trusted: boolean;
  adminPanel: boolean;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

const KEY = ['devices'];

/** Where the staff member is signed in, and signing those places out. Every action answers with the new list. */
export function useDevices() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: KEY, queryFn: () => get<Device[]>('/auth/sessions') });
  const onSuccess = (devices: Device[]) => qc.setQueryData(KEY, devices);
  const signOut = useMutation({ mutationFn: (id: string) => del<Device[]>(`/auth/sessions/${id}`), onSuccess });
  const signOutOthers = useMutation({ mutationFn: () => post<Device[]>('/auth/sessions/sign-out-others'), onSuccess });
  const trust = useMutation({ mutationFn: (trusted: boolean) => patch<Device[]>('/auth/sessions/current', { trusted }), onSuccess });
  return { list, signOut, signOutOthers, trust };
}
