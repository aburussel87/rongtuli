'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Search } from '@/components/icons';

export function SearchBox({ className = '', autoFocus, onSearch }: { className?: string; autoFocus?: boolean; /** After a search was sent. */ onSearch?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  useEffect(() => setQ(params.get('q') ?? ''), [params]);
  return (
    <form
      role="search"
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/explore${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
        onSearch?.();
      }}
    >
      <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
      <input
        type="search"
        enterKeyHint="search"
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search art, artists, tags"
        aria-label="Search art, artists, tags"
        className="field h-10 pl-10 text-sm [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}
