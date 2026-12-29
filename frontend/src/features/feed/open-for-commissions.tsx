'use client';
import { Skeleton } from '@/components/skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Avatar } from '@/components/ui';
import { get, qs } from '@/lib/api';
import type { Paginated } from '@/lib/types';
import type { ArtistRow } from './types';

export function OpenForCommissions() {
  const { data, isLoading } = useQuery({
    queryKey: ['artists', 'open'],
    queryFn: () => get<Paginated<ArtistRow>>(`/artists${qs({ commissionsOpen: true, limit: 12 })}`),
  });
  if (isLoading) return <Skeleton of="artists" label="Loading artists" />;
  if (!data?.data.length) return null;
  return (
    <section className="card px-4 py-4 sm:px-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold">Open for commissions</h2>
        <Link href="/explore?commissionsOpen=true" className="link text-xs">
          See all
        </Link>
      </div>
      <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1 pt-1.5">
        {data.data.map((a) => (
          <Link key={a.id} href={`/@${a.username}`} className="flex w-16 shrink-0 flex-col items-center gap-1.5 transition duration-300 ease-[var(--spring)] hover:-translate-y-1">
            <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={52} ring />
            <span className="w-full truncate text-center text-[11px] text-muted">{a.displayName.split(' ')[0]} {a.displayName.split(' ')[1]?.[0] ?? ''}{a.displayName.split(' ')[1] ? '.' : ''}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
