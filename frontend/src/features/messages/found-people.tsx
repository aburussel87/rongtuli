'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Avatar, Spinner } from '@/components/ui';
import { get, post, qs } from '@/lib/api';
import { seedPresence } from '@/lib/presence';
import { useToast } from '@/lib/toast';
import { PresenceDot } from './presence';

export interface FoundPerson {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reason: 'chatted' | 'mutual' | 'following' | 'follows_you' | null;
  online: boolean;
  lastSeenAt: string | null;
}

const REASON: Record<NonNullable<FoundPerson['reason']>, string> = {
  chatted: 'You’ve messaged',
  mutual: 'You follow each other',
  following: 'You follow',
  follows_you: 'Follows you',
};

/** People are found from two letters on. */
export const isLongEnough = (q: string) => q.replace(/^@/, '').length >= 2;

/** People to message, best match first. An empty search gives suggestions, unless `suggest` is off. */
export function usePeople(q: string, suggest = true) {
  const people = useQuery({
    queryKey: ['people', q],
    queryFn: () => get<FoundPerson[]>(`/conversations/people${qs({ q })}`),
    enabled: q ? isLongEnough(q) : suggest,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
  useEffect(() => {
    if (people.data) seedPresence(people.data);
  }, [people.data]);
  return people;
}

/** Opens the chat with someone, new or not. */
export function useStartChat(onDone?: () => void) {
  const router = useRouter();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => post<{ id: string }>(`/conversations/with/${encodeURIComponent(username)}`),
    onSuccess: ({ id }) => {
      onDone?.();
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      router.push(`/messages/${id}`);
    },
  });
}

export function FoundPersonRow({ p, opening }: { p: FoundPerson; opening: boolean }) {
  return (
    <>
      <span className="relative shrink-0">
        <Avatar name={p.displayName} username={p.username} url={p.avatarUrl} size={40} />
        <PresenceDot userId={p.id} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{p.displayName}</span>
        <span className="block truncate text-xs text-muted">
          @{p.username}
          {p.reason && ` · ${REASON[p.reason]}`}
        </span>
      </span>
      {opening && <Spinner className="text-primary" />}
    </>
  );
}

/** Under the chats that match a search: people on Tulio who match too. */
export function MorePeople({ people }: { people: FoundPerson[] }) {
  const toast = useToast();
  const start = useStartChat();
  if (!people.length) return null;
  return (
    <section>
      <h2 className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted">More people on Tulio</h2>
      <ul>
        {people.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              disabled={start.isPending}
              onClick={() => start.mutate(p.username, { onError: (e) => toast(e.message, { tone: 'bad' }) })}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-surface-2"
            >
              <FoundPersonRow p={p} opening={start.isPending && start.variables === p.username} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
