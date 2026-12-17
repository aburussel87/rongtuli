'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { FollowButton } from '@/components/actions';
import { RequireLogin } from '@/components/require-login';
import { Avatar, Empty, ErrorBox, PageLoader } from '@/components/ui';
import { get } from '@/lib/api';
import type { ArtistSummary } from '@/lib/types';

function Following() {
  const q = useQuery({ queryKey: ['following'], queryFn: () => get<ArtistSummary[]>('/me/following') });
  if (q.isLoading) return <PageLoader />;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="h1 mb-5">Following</h1>
      <ErrorBox error={q.error} />
      {q.data?.length === 0 && <Empty title="You're not following anyone yet" body="Follow artists to see their new work in your feed." action={<Link href="/explore" className="btn btn-primary">Find artists</Link>} />}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {q.data?.map((a) => (
          <li key={a.id} className="card flex min-w-0 items-center gap-3 p-4">
            <Link href={`/@${a.username}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={48} />
              <div className="min-w-0">
                <p className="truncate font-bold">{a.displayName}</p>
                <p className="truncate text-sm text-muted">
                  @{a.username}
                  {a.location ? ` · ${a.location}` : ''}
                </p>
                {a.commissionsOpen && <p className="text-xs font-semibold text-good">Open for commissions</p>}
              </div>
            </Link>
            <FollowButton username={a.username} following />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function FollowingPage() {
  return (
    <RequireLogin>
      <Following />
    </RequireLogin>
  );
}
