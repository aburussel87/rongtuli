'use client';
import { useSyncExternalStore } from 'react';

/**
 * Tiny shared stores for live chat state that arrives over the socket: who is online, and who is
 * typing where. Seeded from API responses, then kept current by socket events (see live.tsx).
 */
function store<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      value = next;
      subs.forEach((s) => s());
    },
    subscribe(fn: () => void) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
  };
}

// ───────────── Presence ─────────────

export interface Presence {
  online: boolean;
  lastSeenAt: string | null;
}

const presence = store<Record<string, Presence>>({});

export function setPresence(userId: string, p: Presence) {
  const cur = presence.get()[userId];
  if (cur && cur.online === p.online && cur.lastSeenAt === p.lastSeenAt) return;
  presence.set({ ...presence.get(), [userId]: p });
}

/** Seeds from API data (people objects that carry `online`/`lastSeenAt`). */
export function seedPresence(people: { id: string; online?: boolean; lastSeenAt?: string | null }[]) {
  for (const p of people) if (typeof p.online === 'boolean') setPresence(p.id, { online: p.online, lastSeenAt: p.lastSeenAt ?? null });
}

export function usePresence(userId: string | undefined): Presence | undefined {
  return useSyncExternalStore(
    presence.subscribe,
    () => (userId ? presence.get()[userId] : undefined),
    () => undefined,
  );
}

export const ACTIVE_NOW = 'Active now';

/** "Active now", "Active 5m ago", or "Inactive" when we don't know when they were last here. */
export function presenceLabel(p: Presence | undefined): string | null {
  if (!p) return null;
  if (p.online) return ACTIVE_NOW;
  if (!p.lastSeenAt) return 'Inactive';
  const mins = Math.max(1, Math.round((Date.now() - new Date(p.lastSeenAt).getTime()) / 60_000));
  if (mins < 60) return `Active ${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Active ${hours}h ago`;
  return `Active ${Math.round(hours / 24)}d ago`;
}

// ───────────── Typing ─────────────

/** conversationId → userId → time the indicator expires. */
const typing = store<Record<string, Record<string, number>>>({});
const TYPING_SHOW_MS = 6_000;

export function setTyping(conversationId: string, userId: string, on: boolean) {
  const all = typing.get();
  const conv = { ...(all[conversationId] ?? {}) };
  if (on) conv[userId] = Date.now() + TYPING_SHOW_MS;
  else delete conv[userId];
  typing.set({ ...all, [conversationId]: conv });
  // Drop the indicator if no refresh arrives (lost "stopped typing" signal, closed tab).
  if (on) setTimeout(() => {
    const exp = typing.get()[conversationId]?.[userId];
    if (exp && exp <= Date.now()) setTyping(conversationId, userId, false);
  }, TYPING_SHOW_MS + 50);
}

export function clearTyping() {
  typing.set({});
}

const NO_ONE: string[] = [];
const typingCache = new Map<string, { src: Record<string, number> | undefined; ids: string[] }>();

/** IDs of people currently typing in a conversation. */
export function useTyping(conversationId: string): string[] {
  return useSyncExternalStore(
    typing.subscribe,
    () => {
      const src = typing.get()[conversationId];
      const cached = typingCache.get(conversationId);
      if (cached && cached.src === src) return cached.ids;
      const ids = src ? Object.keys(src) : NO_ONE;
      typingCache.set(conversationId, { src, ids });
      return ids;
    },
    () => NO_ONE,
  );
}
