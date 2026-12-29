'use client';
import { Picture } from '@/components/picture';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Filters, ListView, NoteDialog, NothingHere, PageHeader, SearchField, StatusPill, useDebounced, useList } from '@/components/admin';
import { Check, Clock, Images, Pencil, Trash } from '@/components/icons';
import { Tabs } from '@/components/ui';
import { CheckSettings } from '@/features/artworks/check-settings';
import { CheckDialog } from '@/features/artworks/check-dialog';
import { kindOf, type Art } from '@/features/artworks/types';
import { post } from '@/lib/api';
import { can, useStaff } from '@/lib/auth';
import { date, money, SITE_URL } from '@/lib/format';
import { useToast } from '@/lib/toast';

const TABS = [
  { value: 'PENDING', label: 'To check', icon: Clock },
  { value: 'PUBLISHED', label: 'Published', icon: Check },
  { value: 'DRAFT', label: 'Drafts', icon: Pencil },
  { value: 'REMOVED', label: 'Removed', icon: Trash },
  { value: '', label: 'All', icon: Images },
];

export default function ArtworksPage() {
  const { me } = useStaff();
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('PENDING');
  const [checking, setChecking] = useState<Art | null>(null);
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
      <PageHeader title="Artworks" note="Uploads that need a check wait here. Work marked as AI-generated is labelled and never needs one." />
      {can(me, 'settings') && <CheckSettings />}
      <Tabs tabs={TABS} value={status} onChange={setStatus} />
      <Filters>
        <SearchField label="Search artworks" placeholder="Search title or @artist" value={search} onChange={setSearch} />
      </Filters>
      <ListView shape="tiles" query={q}>
        {(rows) => rows.length === 0 ? <NothingHere /> : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((a) => (
              <li key={a.id} className="card flex min-w-0 gap-3 p-3">
                <a
                  href={`${SITE_URL}/art/${a.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    // Not public yet, so there is no page to open.
                    if (a.status !== 'PENDING') return;
                    e.preventDefault();
                    setChecking(a);
                  }}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-surface-2"
                >
                  {a.images[0] && <Picture src={a.images[0].url} alt="" className="h-full w-full object-cover" />}
                </a>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-bold">{a.title}</p>
                    <StatusPill status={a.status === 'PENDING' ? 'REVIEW' : a.status} label={a.status === 'PENDING' ? (a.waitingFor === 'AI' ? 'With the AI' : 'To check') : undefined} />
                  </div>
                  <p className="truncate text-xs text-muted">
                    @{a.artist.username} · {date(a.createdAt)} · {kindOf(a)}
                    {a.isMature ? ' · mature' : ''}
                    {a.aiPercent !== null && ` · AI ${a.aiPercent}%`}
                  </p>
                  <p className="text-xs text-muted">
                    {a.priceFromCents !== null ? `from ${money(a.priceFromCents)}` : 'not for sale'} · ♥ {a._count.likes} · 💬 {a._count.comments}
                  </p>
                  <div className="mt-auto pt-2">
                    {a.status === 'PENDING' ? (
                      <button className="btn btn-primary btn-sm" onClick={() => setChecking(a)}>
                        Check
                      </button>
                    ) : a.status === 'REMOVED' ? (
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
        )}
      </ListView>
      <CheckDialog art={checking} onClose={() => setChecking(null)} />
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
