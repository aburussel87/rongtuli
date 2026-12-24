'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { post } from '@/lib/api';
import type { Thread } from '@/lib/types';

/**
 * Opening the thread marks it read (the GET does it). After that, messages pushed into the open
 * thread are marked read with a small POST, only while the tab is on screen, so the sender's
 * "Seen" is honest. `lastId`: the latest message, null in an empty chat, undefined while loading.
 */
export function useMarkRead(id: string, myId: string | undefined, lastId: string | null | undefined) {
  const qc = useQueryClient();
  /** undefined: not loaded yet; null: nothing marked. */
  const readUpTo = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    readUpTo.current = undefined;
  }, [id]);
  const markReadIfNeeded = useCallback(() => {
    const last = qc.getQueryData<Thread>(['thread', id])?.messages.at(-1);
    if (!last || last.id === readUpTo.current || document.visibilityState !== 'visible') return;
    readUpTo.current = last.id;
    if (last.sender?.id === myId) return; // Sending already counts as reading.
    post(`/conversations/${id}/read`).catch(() => {
      readUpTo.current = null; // Try again next time.
    });
  }, [qc, id, myId]);
  useEffect(() => {
    if (lastId === undefined) return;
    if (readUpTo.current === undefined) {
      readUpTo.current = document.visibilityState === 'visible' ? lastId : null;
      return;
    }
    markReadIfNeeded();
  }, [lastId, markReadIfNeeded]);
  useEffect(() => {
    document.addEventListener('visibilitychange', markReadIfNeeded);
    return () => document.removeEventListener('visibilitychange', markReadIfNeeded);
  }, [markReadIfNeeded]);
}
