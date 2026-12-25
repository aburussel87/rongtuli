'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Avatar } from '@/components/ui';
import { get, qs } from '@/lib/api';

interface Person {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

/** Members whose name matches a search, with or without artworks. */
export const usePeopleFound = (q: string, on: boolean) =>
  useQuery({ queryKey: ['people-found', q], queryFn: () => get<Person[]>(`/people${qs({ q })}`), enabled: on && q.replace(/^@/, '').length >= 2, staleTime: 30_000 }).data ?? [];

export function PeopleFound({ people }: { people: Person[] }) {
  if (!people.length) return null;
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-sm font-bold">People</h2>
      <ul className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
        {people.map((p) => (
          <li key={p.id} className="shrink-0">
            <Link href={`/@${p.username}`} className="card flex w-56 items-center gap-3 p-3 transition hover:border-primary">
              <Avatar name={p.displayName} username={p.username} url={p.avatarUrl} size={44} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{p.displayName}</span>
                <span className="block truncate text-xs text-muted">@{p.username}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
