'use client';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import { useMe } from '@/lib/auth';
import type { AccountKeys } from '@/lib/vault/account-keys';
import { b64 } from '@/lib/vault/bytes';
import { loadKeys } from './device-store';

export interface ServerKeys {
  publicX: string;
  publicEd: string;
  backup: string;
  number: number;
  createdAt: string;
}
/**
 * none: never set up. locked: set up, but not on this device. ready: this device can open and sign.
 * `server` is what the API has: the public keys and the locked backup.
 */
export type MyKeys = { status: 'none'; server: null; keys: null } | { status: 'locked'; server: ServerKeys; keys: null } | { status: 'ready'; server: ServerKeys; keys: AccountKeys };

export const myKeysQuery = (userId: string) =>
  queryOptions({
    queryKey: ['my-keys', userId],
    queryFn: async (): Promise<MyKeys> => {
      const [{ keys: server }, keys] = await Promise.all([get<{ keys: ServerKeys | null }>('/me/keys'), loadKeys(userId)]);
      if (!server) return { status: 'none', server: null, keys: null };
      // Keys that were replaced from another device are no use any more.
      if (!keys || b64(keys.publicX) !== server.publicX || b64(keys.publicEd) !== server.publicEd) return { status: 'locked', server, keys: null };
      return { status: 'ready', server, keys };
    },
    staleTime: 30_000,
  });

export function useMyKeys() {
  const { me } = useMe();
  return useQuery({ ...myKeysQuery(me?.id ?? ''), enabled: !!me });
}
