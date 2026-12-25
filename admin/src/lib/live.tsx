'use client';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ApiError, post } from './api';
import { useStaff } from './auth';
import { useToast } from './toast';
import { initPush } from './push';

const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? 'http://localhost:4000';

/** Which cached queries each server topic invalidates. */
const TOPIC_KEYS: Record<string, string[][]> = {
  reports: [['reports'], ['report'], ['dashboard']],
  disputes: [['disputes'], ['dispute'], ['dashboard']],
  users: [['users'], ['user'], ['dashboard']],
  artworks: [['artworks'], ['dashboard']],
  orders: [['orders'], ['order'], ['dashboard']],
  commissions: [['commissions'], ['dashboard']],
  payouts: [['payouts'], ['dashboard']],
  discounts: [['discounts']],
  // Prices and credit packs arrive under 'settings' too.
  settings: [['settings'], ['pricing'], ['credit-packs'], ['dashboard']],
  plan: [['plans'], ['pricing']],
  promotions: [['promotions'], ['pricing'], ['dashboard']],
  jobs: [['jobs'], ['dashboard']],
  staff: [['staff'], ['me'], ['audit']],
};

const LiveCtx = createContext(false);
export const useLive = () => useContext(LiveCtx);

/** Staff-room updates: the socket only names what changed; data is re-fetched over HTTP. */
export function LiveProvider({ children }: { children: ReactNode }) {
  const { me } = useStaff();
  const qc = useQueryClient();
  const toast = useToast();
  const [live, setLive] = useState(false);
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const meKey = me ? `${me.id}:${me.role}` : null;

  // Keep this browser's alert registration pointed at whoever is signed in.
  useEffect(() => {
    if (meKey) void initPush();
  }, [meKey]);

  useEffect(() => {
    if (!meKey) return;
    let stopped = false;
    let retry = 0;
    const flush = () => {
      for (const t of pending.current) for (const key of TOPIC_KEYS[t] ?? []) void qc.invalidateQueries({ queryKey: key });
      // Every staff change can show up in the audit log.
      void qc.invalidateQueries({ queryKey: ['audit'] });
      pending.current.clear();
      timer.current = null;
    };
    const socket: Socket = io(API_ORIGIN, {
      transports: ['websocket'],
      reconnection: false,
      auth: (cb) => {
        post<{ ticket: string }>('/auth/ws-ticket')
          .then(({ ticket }) => cb({ ticket }))
          .catch((e) => {
            // Signed out from another device: ask again who is signed in, which shows the page as logged out.
            if (e instanceof ApiError && e.status === 401) void qc.invalidateQueries({ queryKey: ['me'] });
            cb({});
          });
      },
    });
    const reconnect = () => {
      if (stopped) return;
      const delay = Math.min(30_000, 1000 * 2 ** retry++) + Math.random() * 500;
      setTimeout(() => !stopped && socket.connect(), delay);
    };
    socket.on('connect', () => {
      retry = 0;
      setLive(true);
      Object.keys(TOPIC_KEYS).forEach((t) => pending.current.add(t));
      flush();
    });
    socket.on('disconnect', () => {
      setLive(false);
      // The server closes the socket when this account's access changes: re-check who we are.
      void qc.invalidateQueries({ queryKey: ['me'] });
      reconnect();
    });
    socket.on('connect_error', () => {
      setLive(false);
      reconnect();
    });
    socket.on('changed', ({ topic }: { topic: string }) => {
      pending.current.add(topic);
      if (!timer.current) timer.current = setTimeout(flush, 500);
    });
    socket.on('notice', (n: { text: string; link?: string }) => toast(n.text, { link: n.link }));
    return () => {
      stopped = true;
      if (timer.current) clearTimeout(timer.current);
      socket.off();
      socket.disconnect();
      setLive(false);
    };
  }, [meKey, qc, toast]);

  return <LiveCtx.Provider value={live}>{children}</LiveCtx.Provider>;
}
