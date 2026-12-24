'use client';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Heart } from '@/components/icons';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';

export function LikeButton({ id, liked, count, onChange }: { id: string; liked: boolean; count?: number; onChange?: (liked: boolean, count: number) => void }) {
  const requireLogin = useRequireLogin();
  const [state, setState] = useState({ liked, count: count ?? 0 });
  const m = useMutation({
    mutationFn: (on: boolean) => api<{ liked: boolean; likeCount: number }>(`/artworks/${id}/like`, { method: on ? 'POST' : 'DELETE' }),
    onSuccess: (r) => {
      setState({ liked: r.liked, count: r.likeCount });
      onChange?.(r.liked, r.likeCount);
    },
  });
  return (
    <button
      aria-pressed={state.liked}
      aria-label={state.liked ? 'Unlike' : 'Like'}
      onClick={() =>
        requireLogin(() => {
          const next = !state.liked;
          setState((s) => ({ liked: next, count: s.count + (next ? 1 : -1) }));
          onChange?.(next, state.count + (next ? 1 : -1));
          m.mutate(next);
        })
      }
      className={`rounded-full p-1.5 transition hover:bg-surface-2 ${state.liked ? 'text-[#e5426b]' : 'text-ink'}`}
    >
      <Heart filled={state.liked} size={22} />
    </button>
  );
}
