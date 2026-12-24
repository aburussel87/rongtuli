'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Bookmark } from '@/components/icons';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { useToast } from '@/lib/toast';

export function SaveButton({ id, saved, className = '' }: { id: string; saved: boolean; className?: string }) {
  const requireLogin = useRequireLogin();
  const qc = useQueryClient();
  const toast = useToast();
  const [on, setOn] = useState(saved);
  const m = useMutation({
    mutationFn: (next: boolean) => api(`/artworks/${id}/save`, { method: next ? 'POST' : 'DELETE' }),
    onSuccess: (_r, next) => {
      void qc.invalidateQueries({ queryKey: ['saved'] });
      toast(next ? 'Saved to your collection' : 'Removed from saved', next ? { link: '/saved' } : {});
    },
  });
  return (
    <button
      aria-pressed={on}
      aria-label={on ? 'Remove from saved' : 'Save'}
      onClick={() =>
        requireLogin(() => {
          setOn(!on);
          m.mutate(!on);
        })
      }
      className={`rounded-full p-1.5 transition hover:bg-surface-2 ${on ? 'text-primary' : 'text-ink'} ${className}`}
    >
      <Bookmark filled={on} size={22} />
    </button>
  );
}
