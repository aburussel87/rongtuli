'use client';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RequireLogin } from '@/components/require-login';
import { Empty, ErrorBox, PageLoader } from '@/components/ui';
import { get, post, qs } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { Notification, Paginated } from '@/lib/types';

function List() {
  const qc = useQueryClient();
  const router = useRouter();
  const q = useInfiniteQuery({
    queryKey: ['notifications'],
    queryFn: ({ pageParam }) => get<Paginated<Notification>>(`/notifications${qs({ page: pageParam, limit: 30 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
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
  if (q.isLoading) return <PageLoader />;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="h1">Notifications</h1>
        {items.some((n) => !n.readAt) && (
          <button className="btn btn-soft btn-sm" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
            Mark all read
          </button>
        )}
      </div>
      <ErrorBox error={q.error} />
      {items.length === 0 && <Empty title="You're all caught up" body="Sales, commission updates, follows and comments show up here." action={<Link href="/" className="btn btn-primary">Back to feed</Link>} />}
      <ul className="card divide-y divide-line overflow-hidden p-0">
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
      {q.hasNextPage && (
        <div className="mt-5 text-center">
          <button className="btn btn-soft" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            Show older
          </button>
        </div>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <RequireLogin>
      <List />
    </RequireLogin>
  );
}
