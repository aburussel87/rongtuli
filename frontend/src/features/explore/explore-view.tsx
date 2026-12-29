'use client';
import { Skeleton } from '@/components/skeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/layout/page-header';
import { Empty, LoadMore } from '@/components/ui';
import { PeopleFound, usePeopleFound } from '@/features/artists/people-found';
import { Masonry } from '@/features/artworks/masonry';
import { PromotedCard } from '@/features/promotions/promoted-card';
import { usePlacements } from '@/features/promotions/use-placements';
import { get, qs } from '@/lib/api';
import { nextPage } from '@/lib/pagination';
import type { ArtworkCard, Paginated } from '@/lib/types';

type Chip = { label: string; params: Record<string, string>; tone?: 'good' };

const CHIPS: Chip[] = [
  { label: 'All', params: {} },
  { label: 'Originals', params: { type: 'ORIGINAL' } },
  { label: 'Prints', params: { type: 'PRINT' } },
  { label: 'Digital', params: { type: 'DIGITAL' } },
  { label: 'Under ৳5,000', params: { maxPriceCents: '500000' } },
  { label: 'Illustration', params: { category: 'ILLUSTRATION' } },
  { label: 'Painting', params: { category: 'PAINTING' } },
  { label: 'Pixel art', params: { category: 'PIXEL_ART' } },
  { label: 'Printmaking', params: { category: 'PRINTMAKING' } },
  { label: 'Artists open for commissions', params: { commissionsOpen: 'true' }, tone: 'good' },
];

const FILTER_KEYS = ['type', 'maxPriceCents', 'category', 'commissionsOpen'];

export function ExploreView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = params.get('q') ?? '';
  const defaultSort = q ? 'relevance' : 'trending';
  const sort = params.get('sort') ?? defaultSort;
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? undefined]));

  const set = (next: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v ? sp.set(k, v) : sp.delete(k));
    router.replace(`${pathname}${sp.toString() ? `?${sp}` : ''}`, { scroll: false });
  };
  const isOn = (c: Chip) =>
    Object.keys(c.params).length === 0
      ? FILTER_KEYS.every((k) => !params.get(k))
      : Object.entries(c.params).every(([k, v]) => params.get(k) === v);
  const toggle = (c: Chip) => {
    const cleared = Object.fromEntries(FILTER_KEYS.map((k) => [k, undefined]));
    set(isOn(c) || Object.keys(c.params).length === 0 ? cleared : { ...cleared, ...c.params });
  };

  const list = useInfiniteQuery({
    queryKey: ['explore', q, sort, filters],
    queryFn: ({ pageParam }) => get<Paginated<ArtworkCard>>(`/artworks${qs({ ...filters, q, sort, page: pageParam, limit: 24 })}`),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  // Promotions fit a search and a category; other filters could show one that doesn't match, so not there.
  const plain = !filters.type && !filters.maxPriceCents && !filters.commissionsOpen;
  const promoted = usePlacements('explore', { q, category: filters.category }, plain);
  // A name search. The filters are about artworks, so people only show without them.
  const people = usePeopleFound(q, plain && !filters.category);
  const promotedArt = new Set(promoted.map((p) => p.artwork?.id));
  const items = (list.data?.pages.flatMap((p) => p.data) ?? []).filter((a) => !promotedArt.has(a.id));
  const total = list.data?.pages[0]?.meta.total;

  return (
    <div>
      <PageHeader
        title={q ? `“${q}”` : 'Explore'}
        note={
          q
            ? `${total ?? '…'} artwork${total === 1 ? '' : 's'}`
            : 'Original work from independent artists. Buy it, save it, or ask for something made for you.'
        }
        action={
          <label className="flex w-full items-center gap-2 text-sm sm:w-auto">
            <span className="text-ink-2">Sort</span>
            <select className="field h-10 min-w-0 flex-1 sm:w-48 sm:flex-none" value={sort} onChange={(e) => set({ sort: e.target.value === defaultSort ? undefined : e.target.value })}>
              {q && <option value="relevance">Best match</option>}
              <option value="trending">Trending</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
        }
      />
      <div className="mb-6 flex flex-wrap gap-2">
        {CHIPS.map((c) => (
          <button
            key={c.label}
            onClick={() => toggle(c)}
            aria-pressed={isOn(c)}
            className={`chip ${isOn(c) ? 'chip-on' : c.tone === 'good' ? 'bg-good-soft text-good hover:bg-good-soft' : ''}`}
          >
            {c.label}
          </button>
        ))}
        {q && (
          <button className="chip" onClick={() => set({ q: undefined })}>
            Clear search ✕
          </button>
        )}
      </div>
      <PeopleFound people={people} />
      {list.isLoading ? (
        <Skeleton of="cards" />
      ) : items.length === 0 && !promoted.length ? (
        <Empty title={people.length ? 'No artworks match' : 'No work matches'} body={people.length ? 'Only people were found for this search.' : 'Try another filter or search term.'} />
      ) : (
        <Masonry items={items} lead={promoted.map((p) => <PromotedCard key={p.id} p={p} />)} />
      )}
      <LoadMore query={list} />
    </div>
  );
}
