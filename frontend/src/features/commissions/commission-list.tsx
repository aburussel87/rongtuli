'use client';
import { Skeleton } from '@/components/skeleton';
import { useQuery } from '@tanstack/react-query';
import { Brush, Check, Clock } from '@/components/icons';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Avatar, Empty, ErrorBox, Tabs } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { commissionStatus, date, money } from '@/lib/format';
import type { CommissionSummary, Paginated } from '@/lib/types';

type Group = 'requests' | 'active' | 'done';

export function CommissionList({ role }: { role: 'buyer' | 'artist' }) {
  const params = useSearchParams();
  const router = useRouter();
  const group = (params.get('group') as Group) || 'active';
  const list = useQuery({
    queryKey: ['commissions', role, group],
    queryFn: () => get<Paginated<CommissionSummary>>(`/commissions${qs({ role, group, limit: 50 })}`),
  });
  const setGroup = (g: Group) => router.replace(`?group=${g}`, { scroll: false });

  return (
    <div>
      <Tabs
        tabs={[
          { value: 'active', label: 'In progress', icon: Brush },
          { value: 'requests', label: role === 'artist' ? 'New requests' : 'Waiting for a quote', icon: Clock },
          { value: 'done', label: 'Finished', icon: Check },
        ]}
        value={group}
        onChange={setGroup}
      />
      <ErrorBox error={list.error} />
      {list.isLoading && <Skeleton of="rows" />}
      {list.data && list.data.data.length === 0 && (
        <Empty
          title="Nothing here yet"
          body={role === 'buyer' ? 'Find an artist you love and ask them to make something just for you.' : 'Requests from buyers will appear here.'}
          action={
            role === 'buyer' ? (
              <Link href="/explore?commissionsOpen=true" className="btn btn-primary">
                Find artists open for commissions
              </Link>
            ) : (
              <Link href="/studio/commissions" className="btn btn-primary">
                Commission settings
              </Link>
            )
          }
        />
      )}
      <ul className="space-y-3">
        {list.data?.data.map((c) => {
          const other = role === 'buyer' ? c.artist : c.buyer;
          const s = commissionStatus(c, role);
          return (
            <li key={c.id}>
              <Link href={`/commissions/${c.id}`} className="card flex min-w-0 items-center gap-4 p-4 transition hover:-translate-y-0.5">
                {other && <Avatar name={other.displayName} username={other.username} url={other.avatarUrl} size={44} />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{c.title}</p>
                  <p className="truncate text-sm text-muted">
                    {role === 'buyer' ? 'by' : 'for'} {other?.displayName ?? 'Deleted account'} · #{c.number} · {date(c.createdAt)}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right sm:block">
                  <p className="font-bold">{money(c.quoteCents ?? c.startingPriceCents)}</p>
                  {c.dueDate && <p className="text-xs text-muted">Due {date(c.dueDate)}</p>}
                </div>
                <span className={`pill shrink-0 ${s.tone}`}>{s.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
