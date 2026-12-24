'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { fetchOlder } from '@/lib/chat';
import { addOlderToCache } from '@/lib/chat-cache';
import type { Thread } from '@/lib/types';

/** Loads older messages when the reader scrolls near the top, and keeps what they were reading in place. */
export function useOlderMessages(id: string, thread: Thread | undefined) {
  const qc = useQueryClient();
  const box = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  /** Distance to the end before older messages are added above. */
  const fromEnd = useRef<number | null>(null);
  const first = thread?.messages[0];
  const load = useMutation({
    mutationFn: () => fetchOlder(id, first!.createdAt),
    onSuccess: (older) => {
      if (box.current) fromEnd.current = box.current.scrollHeight - box.current.scrollTop;
      addOlderToCache(qc, id, older);
    },
  });
  useLayoutEffect(() => {
    if (fromEnd.current === null || !box.current) return;
    box.current.scrollTop = box.current.scrollHeight - fromEnd.current;
    fromEnd.current = null;
  }, [first?.id]);

  const start = useRef(load.mutate);
  useEffect(() => {
    start.current = load.mutate;
  });
  const waiting = !!first && !!thread?.hasMore && !load.isPending && !load.isError;
  useEffect(() => {
    if (!waiting || !top.current || !box.current) return;
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && start.current(), { root: box.current, rootMargin: '300px 0px 0px' });
    seen.observe(top.current);
    return () => seen.disconnect();
  }, [waiting, first?.id]);

  return { box, top, loading: load.isPending, failed: load.isError, retry: () => load.mutate() };
}
