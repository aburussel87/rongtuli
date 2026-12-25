'use client';
import { useMutation } from '@tanstack/react-query';
import { useState, type CSSProperties } from 'react';
import { Heart } from '@/components/icons';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';

const PAINTS = ['#e5426b', ...[5, 1, 4, 2, 3].map((n) => `var(--paint-${n})`), '#1f8fff'];

export function LikeButton({ id, liked, count, onChange }: { id: string; liked: boolean; count?: number; onChange?: (liked: boolean, count: number) => void }) {
  const requireLogin = useRequireLogin();
  const [bursts, setBursts] = useState(0);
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
          if (next) setBursts((n) => n + 1);
          setState((s) => ({ liked: next, count: s.count + (next ? 1 : -1) }));
          onChange?.(next, state.count + (next ? 1 : -1));
          m.mutate(next);
        })
      }
      className={`relative rounded-full p-1.5 transition hover:bg-surface-2 ${state.liked ? 'text-[#e5426b]' : 'text-ink'}`}
    >
      {/* A new key replays the splash on every like. */}
      <span key={bursts} className={`block ${bursts && state.liked ? 'animate-[heart_0.45s_ease-out]' : ''}`}>
        <Heart filled={state.liked} size={22} />
        {bursts > 0 && state.liked && (
          <span className="burst" aria-hidden>
            {PAINTS.map((paint, i) => (
              <i key={paint} style={{ '--drop': paint, '--turn': `${i * (360 / PAINTS.length)}deg` } as CSSProperties} />
            ))}
          </span>
        )}
      </span>
    </button>
  );
}
