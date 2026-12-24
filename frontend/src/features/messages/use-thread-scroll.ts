'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fetchOlder } from '@/lib/chat';
import { addOlderToCache } from '@/lib/chat-cache';
import type { Thread } from '@/lib/types';

/** Closer to the end than this counts as reading the latest messages. */
const NEAR_END = 120;
const LOAD_OLDER_AT = 300;

/**
 * Scrolling in a chat: starts at the end, follows new messages while the reader is there (and counts
 * them while they aren't), keeps their place while older ones load above, and jumps to a message.
 */
export function useThreadScroll(id: string, thread: Thread | undefined, myId: string | undefined, typing: boolean) {
  const qc = useQueryClient();
  const box = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const prev = useRef({ first: '', last: '', height: 0, top: 0, started: false });
  const [below, setBelow] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);

  const older = useMutation({
    mutationFn: async () => {
      const first = qc.getQueryData<Thread>(['thread', id])?.messages[0];
      if (!first) return;
      addOlderToCache(qc, id, await fetchOlder(id, first.createdAt));
    },
  });
  const { mutateAsync, isPending: loadingOlder, isError: olderFailed } = older;
  const busy = useRef<Promise<void> | null>(null);
  /** Loads the page before the first message shown. Safe to call while it's already loading. */
  const loadOlder = useCallback(() => {
    busy.current ??= mutateAsync().finally(() => (busy.current = null));
    return busy.current;
  }, [mutateAsync]);

  const msgs = thread?.messages;
  const hasMore = !!thread?.hasMore;
  const remember = () => {
    const el = box.current;
    if (el) Object.assign(prev.current, { height: el.scrollHeight, top: el.scrollTop });
  };
  const toEnd = useCallback((smooth = true) => {
    following.current = true;
    setBelow(0);
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !msgs?.length) return;
    const p = prev.current;
    const last = msgs[msgs.length - 1];
    // A message of mine keeps its place, and its client id, when the server's copy replaces it.
    const [firstKey, lastKey] = [msgs[0], last].map((m) => m.clientId ?? m.id);
    if (!p.started) {
      toEnd(false);
      p.started = true;
    } else if (firstKey !== p.first && lastKey === p.last) {
      // Older messages went in above: stay on the same one.
      el.scrollTo({ top: el.scrollHeight - p.height + p.top, behavior: 'instant' });
    } else if (lastKey !== p.last) {
      if (following.current || last.sender?.id === myId) toEnd();
      else setBelow((n) => n + 1);
    } else if (following.current) {
      // A reaction or an edit made the end a little taller.
      toEnd();
    }
    p.first = firstKey;
    p.last = lastKey;
    remember();
    // Nothing to scroll yet: there is room for more.
    if (hasMore && !olderFailed && el.scrollHeight - el.clientHeight < LOAD_OLDER_AT) void loadOlder().catch(() => undefined);
  }, [msgs, myId, hasMore, olderFailed, toEnd, loadOlder]);

  useEffect(() => {
    if (typing && following.current) toEnd();
  }, [typing, toEnd]);

  // The keyboard opened, or the message box grew: the end stays in view.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new ResizeObserver(() => following.current && toEnd(false));
    seen.observe(el);
    // Fonts arriving can change the height too.
    void document.fonts?.ready.then(() => following.current && toEnd(false));
    return () => seen.disconnect();
  }, [toEnd]);

  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END) {
      following.current = true;
      if (below) setBelow(0);
    } else if (el.scrollTop < prev.current.top - 1) {
      // Only scrolling up leaves the end: on the way down it may just not be there yet.
      following.current = false;
    }
    remember();
    if (el.scrollTop < LOAD_OLDER_AT && hasMore && !olderFailed) void loadOlder().catch(() => undefined);
  };

  /** Scrolls to a message, loading older ones if needed, and lights it up. False: it isn't in this chat. */
  const jumpTo = async (messageId: string): Promise<boolean> => {
    const find = () => box.current?.querySelector<HTMLElement>(`[data-msg="${CSS.escape(messageId)}"]`);
    for (let tries = 0; !find() && tries < 40; tries++) {
      if (!qc.getQueryData<Thread>(['thread', id])?.hasMore) break;
      try {
        await loadOlder();
      } catch {
        return false;
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    const el = find();
    if (!el) return false;
    following.current = false;
    // Rolling through a long history would take longer than the highlight lasts.
    const far = Math.abs(el.getBoundingClientRect().top) > 3 * window.innerHeight;
    el.scrollIntoView({ block: 'center', behavior: far ? 'instant' : 'smooth' });
    setFlash(messageId);
    setTimeout(() => setFlash((f) => (f === messageId ? null : f)), 1800);
    return true;
  };

  return { box, onScroll, below, toEnd, jumpTo, flash, loadingOlder, olderFailed, retryOlder: () => void loadOlder().catch(() => undefined) };
}
