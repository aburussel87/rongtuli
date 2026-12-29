'use client';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { reportActivity } from './activity';
import { ApiError, post } from './api';
import { useMe } from './auth';
import { clearTyping, setPresence, setTyping, type Presence } from './presence';
import { useToast, type ToastSender } from './toast';
import { addMessageToCache, markDeletedInCache, markReadInCache, setEditedInCache, setReactionInCache, setReceiptInCache } from './chat-cache';
import { initPush } from './push';
import { withDefaults, type Pricing } from './pricing';
import type { Message } from './types';

const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? 'http://localhost:4000';

/** Which cached queries each server topic invalidates. */
const TOPIC_KEYS: Record<string, string[][]> = {
  notifications: [['counts'], ['notifications']],
  messages: [['counts'], ['conversations'], ['thread'], ['library']],
  orders: [['orders'], ['order'], ['studio'], ['dispute']],
  commissions: [['commissions'], ['commission'], ['studio'], ['dispute']],
  cart: [['cart'], ['counts']],
  artworks: [['feed'], ['artwork'], ['my-artworks']],
  ownership: [['my-keys'], ['artwork'], ['original'], ['transfer'], ['ownership']],
  payouts: [['studio'], ['payouts']],
  disputes: [['dispute']],
  plan: [['plan'], ['credits']],
  promotions: [['promotions']],
  jobs: [['jobs'], ['job']],
  prices: [['pricing'], ['quote']],
};

/** Pages that also show something worked out from the prices. */
const PRICED_KEYS = [['plan'], ['credits'], ['job']];
/** They ask the server again spread over this long, so not every open tab does at once. */
const PRICED_SPREAD_MS = 3_000;

/** A connection attempt that hasn't worked after this long is started again. */
const ATTEMPT_MS = 15_000;
/** The server checks who it is just after connecting. Staying connected this long means it let us in. */
const SETTLED_MS = 5_000;

const LiveCtx = createContext(false);
export const useLive = () => useContext(LiveCtx);

const SocketCtx = createContext<Socket | null>(null);
/** The live socket while connected, for the few things the browser sends (typing signals). */
export const useSocket = () => useContext(SocketCtx);

/**
 * Keeps open tabs fresh. Chat messages arrive whole; for everything else the socket only says
 * *what* changed and data is re-fetched through the normal API. Each reconnect fetches a fresh 60-second ticket.
 */
export function LiveProvider({ children }: { children: ReactNode }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const [live, setLive] = useState(false);
  const [connected, setConnected] = useState<Socket | null>(null);
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read inside socket handlers, so a page change doesn't reconnect the socket.
  const pathname = usePathname();
  const path = useRef(pathname);
  path.current = pathname;

  // Keep this browser's push registration pointed at whoever is signed in.
  useEffect(() => {
    if (me?.id) void initPush();
  }, [me?.id]);

  useEffect(() => {
    if (!me) return;
    let socket: Socket | null = null;
    let retry = 0;
    let stopped = false;
    let stopActivity: (() => void) | undefined;

    const flush = () => {
      for (const topic of pending.current) {
        for (const key of TOPIC_KEYS[topic] ?? []) void qc.invalidateQueries({ queryKey: key });
      }
      pending.current.clear();
      timer.current = null;
    };

    socket = io(API_ORIGIN, {
      transports: ['websocket'],
      reconnection: false,
      autoConnect: false,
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

    let next: ReturnType<typeof setTimeout> | undefined;
    let settled: ReturnType<typeof setTimeout> | undefined;
    let priced: ReturnType<typeof setTimeout> | undefined;
    const attempt = () => {
      clearTimeout(next);
      if (stopped || !socket || socket.connected) return;
      // Clears away a half-open attempt first. One that is cut off early raises no event at all,
      // so the timer, not an event, makes sure there is always a next try.
      socket.disconnect().connect();
      next = setTimeout(reconnect, ATTEMPT_MS);
    };
    const reconnect = () => {
      clearTimeout(next);
      if (!stopped) next = setTimeout(attempt, Math.min(30_000, 1000 * 2 ** retry++) + Math.random() * 500);
    };
    const onOnline = () => {
      retry = 0;
      attempt();
    };
    window.addEventListener('online', onOnline);

    socket.on('connect', () => {
      clearTimeout(next);
      // Not at once: being refused again and again must not turn into a request every second.
      settled = setTimeout(() => (retry = 0), SETTLED_MS);
      stopActivity = reportActivity(socket!);
      // Everything sent while this browser was away has reached it now.
      socket!.emit('delivered', {});
      setLive(true);
      setConnected(socket);
      // Events may have been missed while disconnected.
      Object.keys(TOPIC_KEYS).forEach((t) => pending.current.add(t));
      flush();
    });
    socket.on('disconnect', () => {
      clearTimeout(settled);
      stopActivity?.();
      setLive(false);
      setConnected(null);
      clearTyping();
      reconnect();
    });
    socket.on('connect_error', () => {
      setLive(false);
      reconnect();
    });
    socket.on('changed', ({ topic }: { topic: string }) => {
      pending.current.add(topic);
      // Coalesce bursts: refresh each topic at most every ~0.5 s.
      if (!timer.current) timer.current = setTimeout(flush, 500);
    });
    socket.on('notice', (n: { text: string; link?: string; topic?: string; from?: ToastSender; preview?: string }) => {
      if (n.topic === 'messages') {
        // Already in Messages, or looking at this chat (a commission's chat lives on its page): the
        // conversation updates in place, so no pop-up.
        const here = path.current ?? '';
        if (here === '/messages' || here.startsWith('/messages/') || (n.link && here === n.link)) return;
        if (n.from) return toast(n.preview ?? n.text, { link: n.link, from: n.from });
      }
      toast(n.text, { link: n.link });
    });

    // New prices arrive whole, so every price on the page changes at once.
    socket.on('prices', (p: Partial<Pricing>) => {
      qc.setQueryData(['pricing'], withDefaults(p));
      // Someone about to pay must see the new total at once.
      void qc.invalidateQueries({ queryKey: ['quote'] });
      clearTimeout(priced);
      priced = setTimeout(() => PRICED_KEYS.forEach((queryKey) => void qc.invalidateQueries({ queryKey })), Math.random() * PRICED_SPREAD_MS);
    });

    // Chat extras: these carry only IDs, flags and timestamps.
    socket.on('typing', (t: { conversationId: string; userId: string; typing: boolean }) => setTyping(t.conversationId, t.userId, t.typing));
    socket.on('presence', (p: Presence & { userId: string }) => setPresence(p.userId, { online: p.online, lastSeenAt: p.lastSeenAt }));
    // New chat messages arrive whole and go straight into the open thread and the inbox.
    socket.on('message', ({ conversationId, message }: { conversationId: string; message: Message }) => {
      if (message.sender) setTyping(conversationId, message.sender.id, false);
      addMessageToCache(qc, conversationId, message, me?.id);
      if (message.sender?.id !== me?.id) socket?.emit('delivered', { conversationId });
    });
    socket.on('message-updated', (e: { conversationId: string; messageId: string; body: string; editedAt: string }) => setEditedInCache(qc, e));
    socket.on('delivered', (r: { conversationId: string; userId: string; at: string }) => setReceiptInCache(qc, r, 'lastDeliveredAt'));
    socket.on('reaction', (r: { conversationId: string; messageId: string; userId: string; emoji: string | null }) => setReactionInCache(qc, r));
    socket.on('message-deleted', (r: { conversationId: string; messageId: string }) => markDeletedInCache(qc, r));
    socket.on('read', (r: { conversationId: string; userId: string; at: string }) => {
      // I read it (maybe in another tab): clear the unread dot and badge.
      if (r.userId === me?.id) markReadInCache(qc, r.conversationId);
      // Read receipts update the open thread and the inbox in place; no refetch needed.
      setReceiptInCache(qc, r, 'lastReadAt');
    });

    attempt();

    return () => {
      stopped = true;
      clearTimeout(next);
      clearTimeout(settled);
      clearTimeout(priced);
      window.removeEventListener('online', onOnline);
      stopActivity?.();
      socket?.removeAllListeners();
      socket?.close();
      setLive(false);
      setConnected(null);
      clearTyping();
    };
  }, [me?.id, qc, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <LiveCtx.Provider value={live}>
      <SocketCtx.Provider value={connected}>{children}</SocketCtx.Provider>
    </LiveCtx.Provider>
  );
}
