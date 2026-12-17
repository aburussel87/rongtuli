'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Filters, NoteDialog, PageHeader, Pager, Select, StatusPill, useDebounced, useList } from '@/components/admin';
import { ErrorBox, PageLoader } from '@/components/ui';
import { post } from '@/lib/api';
import { date, money, SITE_URL } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface Art {
  id: string;
  slug: string;
  title: string;
  status: string;
  madeHow: string;
  isMature: boolean;
  priceFromCents: number | null;
  createdAt: string;
  artist: { id: string; username: string; displayName: string };
  images: { url: string }[];
  _count: { likes: number; comments: number };
}

export default function ArtworksPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [target, setTarget] = useState<{ art: Art; action: 'remove' | 'restore' } | null>(null);
  const term = useDebounced(search);
  const q = useList<Art>('artworks', '/admin/artworks', { q: term, status });
  const act = useMutation({
    mutationFn: (note: string) => post(`/admin/artworks/${target!.art.id}/${target!.action}`, { note }),
    onSuccess: () => {
      toast(target?.action === 'remove' ? 'Artwork removed. The artist was told.' : 'Artwork restored', { tone: 'good' });
      setTarget(null);
      void qc.invalidateQueries({ queryKey: ['artworks'] });
    },
  });

  return (
    <div>
      <PageHeader title="Artworks" />
      <Filters>
        <input className="field sm:w-72" placeholder="Search title or @artist" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search artworks" />
        <Select label="Status" value={status} onChange={setStatus} options={[['', 'Any status'], ['PUBLISHED', 'Published'], ['DRAFT', 'Draft'], ['REMOVED', 'Removed']]} />
      </Filters>
      <ErrorBox error={q.error} />
      {q.isLoading ? (
        <PageLoader />
      ) : (
        q.data && (
          <>
            {q.data.data.length === 0 && <div className="card px-6 py-12 text-center text-sm text-muted">Nothing matches these filters.</div>}
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {q.data.data.map((a) => (
                <li key={a.id} className="card flex min-w-0 gap-3 p-3">
                  <a href={`${SITE_URL}/art/${a.slug}`} target="_blank" rel="noreferrer" className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {a.images[0] && <img src={a.images[0].url} alt="" className="h-full w-full object-cover" />}
                  </a>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate font-bold">{a.title}</p>
                      <StatusPill status={a.status} />
                    </div>
                    <p className="truncate text-xs text-muted">
                      @{a.artist.username} · {date(a.createdAt)} · {a.madeHow === 'BY_HAND' ? 'by hand' : 'digital'}
                      {a.isMature ? ' · mature' : ''}
                    </p>
                    <p className="text-xs text-muted">
                      {a.priceFromCents !== null ? `from ${money(a.priceFromCents)}` : 'not for sale'} · ♥ {a._count.likes} · 💬 {a._count.comments}
                    </p>
                    <div className="mt-auto pt-2">
                      {a.status === 'REMOVED' ? (
                        <button className="btn btn-soft btn-sm" onClick={() => setTarget({ art: a, action: 'restore' })}>
                          Restore
                        </button>
                      ) : (
                        <button className="btn btn-ghost btn-sm text-bad" onClick={() => setTarget({ art: a, action: 'remove' })}>
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <Pager page={q.page} totalPages={q.data.meta.totalPages} total={q.data.meta.total} setPage={q.setPage} />
          </>
        )
      )}
      <NoteDialog
        open={!!target}
        title={target?.action === 'remove' ? `Remove “${target.art.title}”?` : `Restore “${target?.art.title}”?`}
        body={target?.action === 'remove' ? 'It is hidden from the site and shop. The artist sees your note and can appeal within 14 days.' : 'It goes back on the site as published.'}
        confirm={target?.action === 'remove' ? 'Remove' : 'Restore'}
        danger={target?.action === 'remove'}
        pending={act.isPending}
        error={act.error}
        onClose={() => setTarget(null)}
        onConfirm={(note) => act.mutate(note)}
      />
    </div>
  );
}
