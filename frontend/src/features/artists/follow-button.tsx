'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useMe, useRequireLogin } from '@/lib/auth';

export function FollowButton({
  username,
  following,
  className = 'btn btn-soft btn-sm',
  onChange,
}: {
  username: string;
  following: boolean;
  className?: string;
  onChange?: (following: boolean, followers: number) => void;
}) {
  const requireLogin = useRequireLogin();
  const { me } = useMe();
  const qc = useQueryClient();
  const [on, setOn] = useState(following);
  const m = useMutation({
    mutationFn: (next: boolean) =>
      api<{ following: boolean; followers: number }>(`/artists/${username}/follow`, { method: next ? 'POST' : 'DELETE' }),
    onSuccess: (r) => {
      onChange?.(r.following, r.followers);
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['suggestions'] });
    },
    onError: () => setOn((v) => !v),
  });
  if (me?.username === username) return null;
  return (
    <button
      className={className}
      aria-pressed={on}
      disabled={m.isPending}
      onClick={() =>
        requireLogin(() => {
          setOn(!on);
          m.mutate(!on);
        })
      }
    >
      {on ? 'Following' : 'Follow'}
    </button>
  );
}
