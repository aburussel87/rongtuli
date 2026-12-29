'use client';
import { useEffect, useState } from 'react';
import { Search } from '@/components/icons';
import { searchPlaces, type Found } from './use-places';

/** Finds an area, a street or a building. */
export function PlaceSearch({ onFound }: { onFound: (found: Found) => void }) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Found[] | null>(null);
  const q = text.trim();
  useEffect(() => {
    if (q.length < 2) return setResults(null);
    let current = true;
    const wait = setTimeout(
      () =>
        searchPlaces(q).then(
          (r) => current && setResults(r),
          () => current && setResults([]),
        ),
      450,
    );
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [q]);
  const choose = (found: Found) => {
    onFound(found);
    setText('');
  };
  return (
    <div className="relative">
      <Search size={17} className="pointer-events-none absolute left-4 top-3.5 text-muted" />
      <input
        className="field pl-11"
        aria-label="Search the map"
        placeholder="Search an area, road or building"
        autoComplete="off"
        maxLength={100}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (results?.[0]) choose(results[0]);
        }}
      />
      {results && (
        <ul className="absolute inset-x-0 top-12 z-10 max-h-64 overflow-y-auto rounded-2xl bg-surface p-1.5 text-sm shadow-[var(--shadow-lift)] ring-1 ring-line">
          {results.map((r, i) => (
            <li key={i}>
              <button type="button" className="w-full rounded-xl px-3 py-2 text-left hover:bg-surface-2" onClick={() => choose(r)}>
                <span className="block break-words font-semibold">{r.name}</span>
                <span className="block break-words text-xs text-muted">{r.note}</span>
              </button>
            </li>
          ))}
          {!results.length && <li className="px-3 py-2 text-muted">Nothing found. Choose it from the lists or press the map.</li>}
        </ul>
      )}
    </div>
  );
}
