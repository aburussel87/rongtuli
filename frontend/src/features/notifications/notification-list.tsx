'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/page-header';
import { Bell } from '@/components/icons';
import { Busy, Empty, ErrorBox, LoadMore } from '@/components/ui';
import { get, post, qs } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { nextPage } from '@/lib/pagination';
import type { Notification, Paginated } from '@/lib/types';

export function NotificationList() {
  const qc = useQueryClient();
  const router = useRouter();
  const q = useInfiniteQuery({
    queryKey: ['notifications'],
    queryFn: ({ pageParam }) => get<Paginated<Notification>>(`/notifications${qs({ page: pageParam, limit: 30 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['notifications'] });
    void qc.invalidateQueries({ queryKey: ['counts'] });
  };
  const readAll = useMutation({ mutationFn: () => post('/notifications/read-all'), onSuccess: refresh });
  const open = async (n: Notification) => {
    if (!n.readAt) await post(`/notifications/${n.id}/read`).then(refresh, () => undefined);
    // Links are always site-relative paths written by the server.
    if (n.link?.startsWith('/')) router.push(n.link);
  };
  const items = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div>
      <PageHeader
        title="Notifications"
        icon={<Bell size={22} />}
        action={
          items.some((n) => !n.readAt) && (
            <button className="btn btn-soft btn-sm" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
              <Busy on={readAll.isPending}>Mark all read</Busy>
            </button>
          )
        }
      />
      <ErrorBox error={q.error} />
      {items.length === 0 && <Empty title="You're all caught up" body="Sales, commission updates, follows, likes and comments show up here." action={<Link href="/" className="btn btn-primary">Back to feed</Link>} />}
      <ul className={`card divide-y divide-line overflow-hidden p-0 ${items.length ? '' : 'hidden'}`}>
        {items.map((n) => (
          <li key={n.id}>
            <button onClick={() => open(n)} className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-surface-2/60 ${n.readAt ? '' : 'bg-primary-soft/40'}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? 'bg-transparent' : 'bg-primary'}`} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className={`block break-words text-sm ${n.readAt ? 'text-ink-2' : 'font-semibold text-ink'}`}>{n.text}</span>
                <span className="text-xs text-muted">{timeAgo(n.createdAt)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <LoadMore query={q} />
    </div>
  );
}
