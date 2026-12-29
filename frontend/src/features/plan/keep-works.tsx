'use client';
import { Skeleton } from '@/components/skeleton';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Check } from '@/components/icons';
import { Picture } from '@/components/picture';
import { Busy, ErrorBox, LoadMore, Modal } from '@/components/ui';
import { get, post, qs } from '@/lib/api';
import { money } from '@/lib/format';
import { nextPage } from '@/lib/pagination';
import { useToast } from '@/lib/toast';
import type { ArtworkCard, Paginated } from '@/lib/types';
import type { Plan } from './types';

/** After a plan ends: which artworks stay visible and for sale. Chosen once, until the artist pays again. */
export function KeepWorks({ plan }: { plan: Plan }) {
  const max = plan.freeArtworks;
  const qc = useQueryClient();
  const toast = useToast();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [asking, setAsking] = useState(false);
  const works = useInfiniteQuery({
    queryKey: ['my-artworks', 'keep'],
    queryFn: ({ pageParam }) => get<Paginated<ArtworkCard>>(`/me/artworks${qs({ status: 'PUBLISHED', page: pageParam, limit: 24 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const items = works.data?.pages.flatMap((p) => p.data) ?? [];
  const loaded = !!works.data;
  useEffect(() => {
    // The ones shown now are the starting point, once the server has picked them.
    if (loaded && !picked) {
      const shown = items.filter((a) => !a.hiddenByPlan).map((a) => a.id);
      setPicked(shown.length <= max ? shown : []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);
  const keep = useMutation({
    mutationFn: () => post<Plan>('/plan/keep', { artworkIds: picked }),
    onSuccess: (next) => {
      setAsking(false);
      qc.setQueryData(['plan'], next);
      for (const key of ['my-artworks', 'feed', 'artist', 'artwork']) void qc.invalidateQueries({ queryKey: [key] });
      toast(`Done. These ${max} artworks stay visible.`, { tone: 'good' });
    },
  });
  if (!picked) return works.isLoading ? <Skeleton of="panel" /> : <ErrorBox error={works.error} />;
  const full = picked.length >= max;
  const toggle = (id: string) => {
    if (picked.includes(id)) setPicked(picked.filter((x) => x !== id));
    else if (full) toast(`You can keep ${max}. Take one out first.`, { tone: 'bad' });
    else setPicked([...picked, id]);
  };
  return (
    <section id="keep" className="card mb-6 scroll-mt-24 p-5 sm:p-6">
      <h3 className="h2">Choose the {max} artworks that stay</h3>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">
        You are on the free plan, which shows {max} artworks. They stay in the feed and for sale; the others are hidden, not deleted. Until you choose, your newest {max} are shown. <b>You can choose once</b>, until you pay for the plan again.
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((a) => {
          const on = picked.includes(a.id);
          return (
            <li key={a.id}>
              <button type="button" aria-pressed={on} onClick={() => toggle(a.id)} className={`relative block w-full overflow-hidden rounded-2xl bg-surface-2 text-left transition ${on ? 'ring-3 ring-primary' : full ? 'opacity-60' : 'hover:ring-2 hover:ring-line'}`}>
                <span className="block aspect-square">{a.image && <Picture src={a.image.url} alt="" className="h-full w-full object-cover" />}</span>
                {on && (
                  <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-primary text-white">
                    <Check size={16} />
                  </span>
                )}
                <span className="block p-2">
                  <span className="block truncate text-sm font-bold">{a.title}</span>
                  <span className="block truncate text-xs text-muted">{a.priceFromCents !== null ? money(a.priceFromCents) : a.badge} · ♥ {a.likeCount}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <LoadMore query={works} />
      <div className="sticky bottom-20 mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 shadow-[var(--shadow-pop)] sm:bottom-4">
        <span aria-live="polite" className="text-sm font-semibold">
          {picked.length} of {max} chosen
        </span>
        <button className="btn btn-primary" disabled={picked.length !== max} onClick={() => setAsking(true)}>
          Keep these {max}
        </button>
      </div>
      <Modal open={asking} onClose={() => setAsking(false)} title={`Keep these ${max} artworks?`}>
        <ul className="list-inside list-disc text-sm">
          {items.filter((a) => picked.includes(a.id)).map((a) => (
            <li key={a.id}>{a.title}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ink-2">You can’t change this until you pay for the artist plan. Paying brings all your artworks back.</p>
        <div className="mt-4 empty:hidden">
          <ErrorBox error={keep.error} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setAsking(false)}>
            Go back
          </button>
          <button className="btn btn-primary" disabled={keep.isPending} onClick={() => keep.mutate()}>
            <Busy on={keep.isPending}>Keep them</Busy>
          </button>
        </div>
      </Modal>
    </section>
  );
}
