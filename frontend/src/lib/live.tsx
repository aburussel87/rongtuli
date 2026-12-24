'use client';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ApiError, post } from './api';
import { useMe } from './auth';
import { clearTyping, setPresence, setTyping, type Presence } from './presence';
import { useToast, type ToastSender } from './toast';
import { addMessageToCache, markDeletedInCache, markReadInCache, setReactionInCache } from './chat-cache';
import { initPush } from './push';
import type { Message, Thread } from './types';

const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? 'http://localhost:4000';

/** Which cached queries each server topic invalidates. */
const TOPIC_KEYS: Record<string, string[][]> = {
  notifications: [['counts'], ['notifications']],
  messages: [['counts'], ['conversations'], ['thread']],
  orders: [['orders'], ['order'], ['studio']],
  commissions: [['commissions'], ['commission'], ['studio']],
  cart: [['cart'], ['counts']],
  artworks: [['feed']],
  payouts: [['studio'], ['payouts']],
};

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
      setTimeout(() => !stopped && socket?.connect(), delay);
    };

    socket.on('connect', () => {
      retry = 0;
      setLive(true);
      setConnected(socket);
      // Events may have been missed while disconnected.
      Object.keys(TOPIC_KEYS).forEach((t) => pending.current.add(t));
      flush();
    });
    socket.on('disconnect', () => {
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

    // Chat extras: these carry only IDs, flags and timestamps.
    socket.on('typing', (t: { conversationId: string; userId: string; typing: boolean }) => setTyping(t.conversationId, t.userId, t.typing));
    socket.on('presence', (p: Presence & { userId: string }) => setPresence(p.userId, { online: p.online, lastSeenAt: p.lastSeenAt }));
    // New chat messages arrive whole and go straight into the open thread and the inbox.
    socket.on('message', ({ conversationId, message }: { conversationId: string; message: Message }) => {
      if (message.sender) setTyping(conversationId, message.sender.id, false);
      addMessageToCache(qc, conversationId, message, me?.id);
    });
    socket.on('reaction', (r: { conversationId: string; messageId: string; userId: string; emoji: string | null }) => setReactionInCache(qc, r));
    socket.on('message-deleted', (r: { conversationId: string; messageId: string }) => markDeletedInCache(qc, r));
    socket.on('read', (r: { conversationId: string; userId: string; at: string }) => {
      // I read it (maybe in another tab): clear the unread dot and badge.
      if (r.userId === me?.id) markReadInCache(qc, r.conversationId);
      // Read receipts update the open thread in place; no refetch needed.
      qc.setQueryData<Thread>(['thread', r.conversationId], (t) =>
        t && { ...t, participants: t.participants.map((p) => (p.id === r.userId ? { ...p, lastReadAt: r.at } : p)) },
      );
    });

    return () => {
      stopped = true;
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
