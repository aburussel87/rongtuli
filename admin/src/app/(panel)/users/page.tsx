'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Filters, PageHeader, Pager, Select, StatusPill, TableCard, useDebounced, useList } from '@/components/admin';
import { Avatar, ErrorBox, PageLoader } from '@/components/ui';
import { date, humanize, memberState } from '@/lib/format';

interface MemberRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: string;
  isActive: boolean;
  suspendedUntil: string | null;
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  _count: { artworks: number; sales: number; purchases: number; moderationActions: number };
}

export default function UsersPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [state, setState] = useState('');
  const term = useDebounced(search);
  const q = useList<MemberRow>('users', '/admin/users', { q: term, state });

  return (
    <div>
      <PageHeader title="Members" />
      <Filters>
        <input className="field sm:w-72" placeholder="Search name, @username or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search members" />
        <Select label="State" value={state} onChange={setState} options={[['', 'Any state'], ['active', 'Active'], ['suspended', 'Suspended'], ['closed', 'Closed or banned']]} />
      </Filters>
      <ErrorBox error={q.error} />
      {q.isLoading ? (
        <PageLoader />
      ) : (
        q.data && (
          <>
            <TableCard empty={q.data.data.length === 0}>
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Email</th>
                  <th>Works / sales</th>
                  <th>Joined</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((u) => {
                  const s = memberState(u);
                  return (
                    <tr key={u.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => router.push(`/users/${u.id}`)}>
                      <td className="main">
                        <Link href={`/users/${u.id}`} className="flex min-w-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <Avatar name={u.displayName} username={u.username} url={u.avatarUrl} size={32} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold hover:underline">{u.displayName}</span>
                            <span className="block truncate text-xs font-normal text-muted">
                              @{u.username}
                              
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td data-label="Email" className="wide break-all">
                        {u.email}
                      </td>
                      <td data-label="Works / sales">
                        {u._count.artworks} / {u._count.sales}
                        {u._count.moderationActions > 0 && <span className="ml-1 text-xs text-warn">· {u._count.moderationActions} actions</span>}
                      </td>
                      <td data-label="Joined">{date(u.createdAt)}</td>
                      <td className="actions">
                        <StatusPill status={s} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableCard>
            <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
          </>
        )
      )}
    </div>
  );
}
