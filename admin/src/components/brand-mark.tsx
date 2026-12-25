/* Copied from frontend/src/components/brand-mark.tsx by scripts/sync-shared.ts. Edit it there. */
import { useId } from 'react';

/** Tulio brush mark. */
export function BrandMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a50ee" />
          <stop offset="1" stopColor="#2c2596" />
        </linearGradient>
        <linearGradient id={`${id}paint`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f6c445" />
          <stop offset="0.5" stopColor="#ef6a3a" />
          <stop offset="1" stopColor="#e5578f" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id}bg)`} />
      <path d="M10 47c5-1 8-6 13-6s7 5 12 5 7-4 10-6" fill="none" stroke={`url(#${id}paint)`} strokeWidth="7" strokeLinecap="round" />
      <path d="M53 9 39.5 26" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M38.6 24.2l4.4 3.5-2.6 3.3-4.4-3.5z" fill="#c9c5f7" />
      <path d="M36 27.5l4.4 3.5c-2.2 4.6-5.6 7.5-10.6 9.1-.9.3-1.6-.6-1.1-1.4 2.7-4.6 4.3-8.2 7.3-11.2z" fill="#f6c445" />
    </svg>
  );
}
