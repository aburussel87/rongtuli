'use client';
import { Skeleton } from '@/components/skeleton';
import { useQuery } from '@tanstack/react-query';
import { Empty, Stars } from '@/components/ui';
import { get, qs } from '@/lib/api';
import type { Paginated, Review } from '@/lib/types';

export function ReviewList({ username, limit, compactView = false }: { username: string; limit: number; compactView?: boolean }) {
  const { data, isLoading } = useQuery({
    queryKey: ['reviews', username, limit],
    queryFn: () => get<Paginated<Review>>(`/artists/${username}/reviews${qs({ limit })}`),
  });
  if (isLoading) return <Skeleton of="lines" label="Loading reviews" />;
  if (!data) return null;
  if (data.data.length === 0) return compactView ? null : <Empty title="No reviews yet" body="Reviews appear after orders and commissions are completed." />;
  return (
    <ul className={compactView ? 'divide-y divide-line' : 'space-y-3'}>
      {data.data.map((r) => (
        <li key={r.id} className={compactView ? 'py-3' : 'card p-4'}>
          <p className="text-sm font-bold">
            {r.author ? `${r.author.displayName.split(' ')[0]} ${r.author.displayName.split(' ')[1]?.[0] ?? ''}.` : 'Former member'} · {r.kind}
          </p>
          {!compactView && <Stars rating={r.rating} />}
          <p className="mt-0.5 text-sm text-ink-2">{r.body}</p>
        </li>
      ))}
    </ul>
  );
}
