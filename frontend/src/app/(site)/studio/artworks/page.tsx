'use client';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, ErrorBox, Modal, PageLoader, Tabs } from '@/components/ui';
import { del, get, post, qs } from '@/lib/api';
import { date, money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ArtworkCard, Paginated } from '@/lib/types';

type Filter = '' | 'PUBLISHED' | 'DRAFT' | 'REMOVED';
const STATUS: Record<string, { label: string; tone: string }> = {
  PUBLISHED: { label: 'Published', tone: 'bg-good-soft text-good' },
  DRAFT: { label: 'Draft', tone: 'bg-surface-2 text-muted' },
  REMOVED: { label: 'Removed', tone: 'bg-bad-soft text-bad' },
};

export default function StudioArtworks() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<Filter>('');
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<ArtworkCard | null>(null);
  const q = useQuery({
    queryKey: ['my-artworks', status, page],
    queryFn: () => get<Paginated<ArtworkCard>>(`/me/artworks${qs({ status, page, limit: 24 })}`),
    placeholderData: keepPreviousData,
  });
  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'publish' | 'unpublish' | 'delete' }) =>
      action === 'delete' ? del(`/artworks/${id}`) : post(`/artworks/${id}/${action}`),
    onSuccess: (_d, v) => {
      toast(v.action === 'publish' ? 'Published' : v.action === 'unpublish' ? 'Moved to drafts' : 'Deleted', { tone: 'good' });
      setDeleting(null);
      void qc.invalidateQueries({ queryKey: ['my-artworks'] });
      void qc.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  return (
    <div>
      <h1 className="h1 mb-5">Artworks</h1>
      <Tabs
        tabs={[
          { value: '' as Filter, label: 'All' },
          { value: 'PUBLISHED', label: 'Published' },
          { value: 'DRAFT', label: 'Drafts' },
          { value: 'REMOVED', label: 'Removed' },
        ]}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        action={
          <Link href="/upload" className="btn btn-primary">
            Upload
          </Link>
        }
      />
      <ErrorBox error={q.error} />
      {q.isLoading && <PageLoader />}
      {q.data && q.data.data.length === 0 && (
        <Empty title="Nothing here yet" body="Upload your work to share it and sell it." action={<Link href="/upload" className="btn btn-primary">Upload art</Link>} />
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {q.data?.data.map((a) => {
          const s = STATUS[a.status];
          return (
            <li key={a.id} className="card flex min-w-0 gap-3 p-3">
              <Link href={`/art/${a.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {a.image && <img src={a.image.url} alt="" className="h-full w-full object-cover" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/art/${a.slug}`} className="truncate font-bold hover:underline">
                    {a.title}
                  </Link>
                  <span className={`pill shrink-0 ${s.tone}`}>{s.label}</span>
                </div>
                <p className="truncate text-xs text-muted">
                  {a.priceFromCents !== null ? `From ${money(a.priceFromCents)}` : 'Not for sale'} · ♥ {a.likeCount}
                  {a.publishedAt ? ` · ${date(a.publishedAt)}` : ''}
                </p>
                <div className="mt-auto flex flex-wrap gap-1 pt-2">
                  {a.status !== 'REMOVED' && (
                    <Link href={`/upload?edit=${a.id}`} className="btn btn-soft btn-sm">
                      Edit
                    </Link>
                  )}
                  {a.status === 'DRAFT' && (
                    <button className="btn btn-primary btn-sm" disabled={act.isPending} onClick={() => act.mutate({ id: a.id, action: 'publish' })}>
                      Publish
                    </button>
                  )}
                  {a.status === 'PUBLISHED' && (
                    <button className="btn btn-ghost btn-sm" disabled={act.isPending} onClick={() => act.mutate({ id: a.id, action: 'unpublish' })}>
                      Unpublish
                    </button>
                  )}
                  <button className="btn btn-ghost btn-sm text-bad" onClick={() => setDeleting(a)}>
                    Delete
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {q.data && q.data.meta.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-sm">
          <button className="btn btn-soft btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {q.data.meta.totalPages}
          </span>
          <button className="btn btn-soft btn-sm" disabled={page >= q.data.meta.totalPages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete this artwork?">
        <p className="text-sm text-ink-2">
          “{deleting?.title}” will be removed from your profile and the shop. Past orders keep their records. This can't be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setDeleting(null)}>
            Keep it
          </button>
          <button className="btn btn-danger" disabled={act.isPending} onClick={() => deleting && act.mutate({ id: deleting.id, action: 'delete' })}>
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
