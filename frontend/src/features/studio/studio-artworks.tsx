'use client';
import { Skeleton } from '@/components/skeleton';
import { Clock, Eye, Images, Pencil, Trash } from '@/components/icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Busy, Empty, ErrorBox, Modal, Pagination, Tabs } from '@/components/ui';
import { del, get, post, qs } from '@/lib/api';
import { publishedText } from '@/features/artworks/art-state';
import { useToast } from '@/lib/toast';
import type { ArtworkCard, Paginated } from '@/lib/types';
import { ArtworkRow } from './artwork-row';

type Filter = '' | 'PUBLISHED' | 'PENDING' | 'DRAFT' | 'REMOVED';

export function StudioArtworks() {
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
      action === 'delete' ? del<ArtworkCard>(`/artworks/${id}`) : post<ArtworkCard>(`/artworks/${id}/${action}`),
    onSuccess: (now, v) => {
      toast(v.action === 'publish' ? publishedText(now.status) : v.action === 'unpublish' ? 'Moved to drafts' : 'Deleted', { tone: 'good' });
      setDeleting(null);
      void qc.invalidateQueries({ queryKey: ['my-artworks'] });
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['plan'] });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  return (
    <div>
      <h2 className="h2 mb-4">Artworks</h2>
      <Tabs
        tabs={[
          { value: '' as Filter, label: 'All', icon: Images },
          { value: 'PUBLISHED', label: 'Published', icon: Eye },
          { value: 'PENDING', label: 'Being checked', icon: Clock },
          { value: 'DRAFT', label: 'Drafts', icon: Pencil },
          { value: 'REMOVED', label: 'Removed', icon: Trash },
        ]}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
      />
      <ErrorBox error={q.error} />
      {q.isLoading && <Skeleton of="tiles" />}
      {q.data && q.data.data.length === 0 && (
        <Empty title="Nothing here yet" body="Upload your work to share it and sell it." action={<Link href="/upload" className="btn btn-primary">Upload art</Link>} />
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {q.data?.data.map((a) => (
          <ArtworkRow key={a.id} art={a} busy={act.isPending} acting={act.isPending && act.variables.id === a.id} onAct={(action) => act.mutate({ id: a.id, action })} onDelete={() => setDeleting(a)} />
        ))}
      </ul>
      {q.data && <Pagination page={page} totalPages={q.data.meta.totalPages} onChange={setPage} />}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete this artwork?">
        <p className="text-sm text-ink-2">
          “{deleting?.title}” will be removed from your profile and the shop. Past orders keep their records. This can't be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setDeleting(null)}>
            Keep it
          </button>
          <button className="btn btn-danger" disabled={act.isPending} onClick={() => deleting && act.mutate({ id: deleting.id, action: 'delete' })}>
            <Busy on={act.isPending}>
              Delete
            </Busy>
          </button>
        </div>
      </Modal>
    </div>
  );
}
