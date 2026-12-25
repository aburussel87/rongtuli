/* Copied from frontend/src/components/ui/stars.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex text-[#e2a314]" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" fill={i <= Math.round(rating) ? 'currentColor' : 'var(--color-line)'}>
          <path d="M10 1.5 12.6 7l6 .6-4.5 4 1.3 5.9L10 14.6 4.6 17.5 5.9 11.6 1.4 7.6l6-.6L10 1.5Z" />
        </svg>
      ))}
    </span>
  );
}
