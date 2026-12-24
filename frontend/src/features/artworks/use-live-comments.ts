'use client';
import { useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSocket } from '@/lib/live';
import type { Comment, Paginated } from '@/lib/types';

type Pages = InfiniteData<Paginated<Comment>>;
type Person = Comment['author'];

/** Hide "typing" if no repeat arrives (lost signal, closed tab). */
const TYPING_SHOW_MS = 6_000;

/**
 * Keeps an open artwork page's comments live: new ones appear, deleted ones go, and returns who is
 * writing one right now. Needs a signed-in visitor, like everything live.
 */
export function useLiveComments(artworkId: string): Person[] {
  const socket = useSocket();
  const qc = useQueryClient();
  const [typing, setTyping] = useState<Person[]>([]);

  useEffect(() => {
    if (!socket) return;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const stopped = (userId: string) => {
      clearTimeout(timers.get(userId));
      timers.delete(userId);
      setTyping((people) => (people.some((p) => p.id === userId) ? people.filter((p) => p.id !== userId) : people));
    };
    const onTyping = (t: { artworkId: string; user: Person; typing: boolean }) => {
      if (t.artworkId !== artworkId) return;
      if (!t.typing) return stopped(t.user.id);
      clearTimeout(timers.get(t.user.id));
      timers.set(t.user.id, setTimeout(() => stopped(t.user.id), TYPING_SHOW_MS));
      setTyping((people) => (people.some((p) => p.id === t.user.id) ? people : [...people, t.user]));
    };
    const onComment = (c: { artworkId: string; comment: Comment }) => {
      if (c.artworkId !== artworkId) return;
      stopped(c.comment.author.id);
      addComment(qc, artworkId, c.comment);
    };
    const onRemoved = (r: { artworkId: string; id: string }) => {
      if (r.artworkId === artworkId) removeComment(qc, artworkId, r.id);
    };
    socket.on('comment-typing', onTyping);
    socket.on('comment', onComment);
    socket.on('comment-removed', onRemoved);
    // Once let in, fetch what was posted between loading the page (or losing the connection) and now.
    socket.emit('watch-artwork', artworkId, (ok: boolean) => ok && void qc.invalidateQueries({ queryKey: ['comments', artworkId] }));
    return () => {
      socket.off('comment-typing', onTyping);
      socket.off('comment', onComment);
      socket.off('comment-removed', onRemoved);
      if (socket.connected) socket.emit('watch-artwork', null);
      timers.forEach((t) => clearTimeout(t));
      setTyping([]);
    };
  }, [socket, artworkId, qc]);

  return typing;
}

function setTotal(pages: Paginated<Comment>[], by: number) {
  return pages.map((p) => ({ ...p, meta: { ...p.meta, total: p.meta.total + by } }));
}

function addComment(qc: QueryClient, artworkId: string, comment: Comment) {
  qc.setQueryData<Pages>(['comments', artworkId], (d) => {
    if (!d?.pages.length || d.pages.some((p) => p.data.some((c) => c.id === comment.id))) return d;
    const [first, ...rest] = setTotal(d.pages, 1);
    return { ...d, pages: [{ ...first, data: [comment, ...first.data] }, ...rest] };
  });
}

function removeComment(qc: QueryClient, artworkId: string, id: string) {
  qc.setQueryData<Pages>(['comments', artworkId], (d) => {
    if (!d?.pages.some((p) => p.data.some((c) => c.id === id))) return d;
    return { ...d, pages: setTotal(d.pages, -1).map((p) => ({ ...p, data: p.data.filter((c) => c.id !== id) })) };
  });
}
