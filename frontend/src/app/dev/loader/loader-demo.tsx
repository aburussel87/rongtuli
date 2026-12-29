'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Skeleton, type Shape } from '@/components/skeleton';
import { SHAPES } from '@/components/skeleton/shapes';
import { Busy, Loader, LoadMore, Spinner } from '@/components/ui';

const PAGES = 6;

export function LoaderDemo() {
  const [seconds, setSeconds] = useState(2);
  const [fail, setFail] = useState(false);
  const list = useInfiniteQuery({
    queryKey: ['dev-loader'],
    queryFn: async ({ pageParam }) => {
      await new Promise((r) => setTimeout(r, seconds * 1000));
      if (fail) throw new Error('Pretend failure');
      return Array.from({ length: 8 }, (_, i) => pageParam * 8 + i + 1);
    },
    initialPageParam: 0,
    getNextPageParam: (_, pages) => (pages.length < PAGES ? pages.length : undefined),
    retry: false,
  });
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
      <h1 className="h1">Loaders</h1>
      {(Object.keys(SHAPES) as Shape[]).map((shape) => (
        <section key={shape} className="card p-5">
          <h2 className="mb-4 font-bold">{shape}</h2>
          <Skeleton of={shape} />
        </section>
      ))}
      <section className="card flex flex-wrap items-center gap-6 p-5">
        <h2 className="w-full font-bold">Small ones</h2>
        <Loader size="sm" />
        <Spinner />
        <button className="btn btn-primary" disabled>
          <Busy on label="Saving…">
            Save
          </Busy>
        </button>
        <button className="btn btn-soft">
          <Spinner /> Checking
        </button>
      </section>
      <section className="card space-y-4 p-5">
        <h2 className="font-bold">An endless list</h2>
        <label className="flex items-center gap-3 text-sm">
          Each page takes {seconds} s
          <input type="range" min={0} max={8} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="flex-1" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> Make the next page fail
        </label>
        <ul className="space-y-3">
          {list.data?.pages.flat().map((n) => (
            <li key={n} className="flex h-28 items-center justify-center rounded-2xl bg-surface-2 text-muted">
              Item {n}
            </li>
          ))}
        </ul>
        {list.isLoading && <Skeleton of="rows" />}
        <LoadMore query={list} />
      </section>
    </main>
  );
}
