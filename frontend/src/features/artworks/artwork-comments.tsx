'use client';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Avatar, ErrorBox } from '@/components/ui';
import { ReportButton } from '@/features/reports/report-button';
import { del, get, post, qs } from '@/lib/api';
import { useMe, useRequireLogin } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import { nextPage } from '@/lib/pagination';
import type { ArtworkDetail, Comment, Paginated } from '@/lib/types';

export function ArtworkComments({ art }: { art: ArtworkDetail }) {
  const { me } = useMe();
  const requireLogin = useRequireLogin();
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const list = useInfiniteQuery({
    queryKey: ['comments', art.id],
    queryFn: ({ pageParam }) => get<Paginated<Comment>>(`/artworks/${art.id}/comments${qs({ page: pageParam, limit: 10 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const add = useMutation({
    mutationFn: () => post(`/artworks/${art.id}/comments`, { body }),
    onSuccess: () => {
      setBody('');
      void qc.invalidateQueries({ queryKey: ['comments', art.id] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => del(`/comments/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comments', art.id] }),
  });
  const comments = list.data?.pages.flatMap((p) => p.data) ?? [];
  const total = list.data?.pages[0]?.meta.total ?? art.commentCount;

  return (
    <section id="comments" className="mt-10 max-w-3xl scroll-mt-24">
      <h2 className="h2 mb-4">Comments ({total})</h2>
      <ul className="space-y-4">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-3">
            <Link href={`/@${c.author.username}`}>
              <Avatar name={c.author.displayName} username={c.author.username} url={c.author.avatarUrl} size={36} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <Link href={`/@${c.author.username}`} className="font-bold hover:underline">
                  {c.author.username}
                </Link>{' '}
                <span className="whitespace-pre-line break-words text-ink-2">{c.body}</span>
              </p>
              <div className="mt-1 flex items-center gap-3 text-xs text-muted">
                <span>{timeAgo(c.createdAt)}</span>
                {me && (me.id === c.author.id || art.isOwner) ? (
                  <button className="font-semibold hover:text-bad" onClick={() => remove.mutate(c.id)}>
                    Delete
                  </button>
                ) : (
                  <ReportButton targetType="COMMENT" targetId={c.id} />
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {list.hasNextPage && (
        <button className="link mt-3 text-sm" onClick={() => list.fetchNextPage()}>
          Show older comments
        </button>
      )}
      {art.allowComments ? (
        <form
          className="mt-5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            requireLogin(() => body.trim() && add.mutate());
          }}
        >
          <input className="field min-w-0 flex-1" placeholder="Add a comment" maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Add a comment" />
          <button className="btn btn-dark" disabled={add.isPending || !body.trim()}>
            Post
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted">The artist has turned off comments on this work.</p>
      )}
      <ErrorBox error={add.error} />
    </section>
  );
}
