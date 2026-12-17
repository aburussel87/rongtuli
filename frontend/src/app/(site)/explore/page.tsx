'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Masonry } from '@/components/art-card';
import { Empty, PageLoader, Spinner } from '@/components/ui';
import { get, qs } from '@/lib/api';
import type { ArtworkCard, Paginated } from '@/lib/types';

type Chip = { label: string; params: Record<string, string>; tone?: 'good' };
const CHIPS: Chip[] = [
  { label: 'All', params: {} },
  { label: 'Originals', params: { type: 'ORIGINAL' } },
  { label: 'Prints', params: { type: 'PRINT' } },
  { label: 'Digital', params: { type: 'DIGITAL' } },
  { label: 'Under $50', params: { maxPriceCents: '5000' } },
  { label: 'Illustration', params: { category: 'ILLUSTRATION' } },
  { label: 'Painting', params: { category: 'PAINTING' } },
  { label: 'Pixel art', params: { category: 'PIXEL_ART' } },
  { label: 'Printmaking', params: { category: 'PRINTMAKING' } },
  { label: 'Artists open for commissions', params: { commissionsOpen: 'true' }, tone: 'good' },
];
const FILTER_KEYS = ['type', 'maxPriceCents', 'category', 'commissionsOpen'];

function ExploreInner() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = params.get('q') ?? '';
  const sort = params.get('sort') ?? 'trending';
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
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });
  const items = list.data?.pages.flatMap((p) => p.data) ?? [];
  const total = list.data?.pages[0]?.meta.total;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="h1">{q ? `“${q}”` : 'Explore'}</h1>
          <p className="mt-1 text-sm text-muted">
            {q
              ? `${total ?? '…'} result${total === 1 ? '' : 's'}`
              : 'Original work from independent artists. Buy it, save it, or ask for something made for you.'}
          </p>
        </div>
        <label className="flex w-full items-center gap-2 text-sm sm:w-auto">
          <span className="text-ink-2">Sort</span>
          <select className="field h-10 min-w-0 flex-1 sm:w-48 sm:flex-none" value={sort} onChange={(e) => set({ sort: e.target.value === 'trending' ? undefined : e.target.value })}>
            <option value="trending">Trending</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </label>
      </div>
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
      {list.isLoading ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <Empty title="No work matches" body="Try another filter or search term." />
      ) : (
        <Masonry items={items} />
      )}
      {list.hasNextPage && (
        <div className="mt-4 flex justify-center">
          <button className="btn btn-soft" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>
            {list.isFetchingNextPage ? <Spinner /> : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ExploreInner />
    </Suspense>
  );
}
