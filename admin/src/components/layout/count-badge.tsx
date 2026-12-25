/* Copied from frontend/src/components/layout/count-badge.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
export function CountBadge({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span key={n} className="absolute animate-pop -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e5542d] px-1 text-[10px] font-bold text-white">
      {n > 9 ? '9+' : n}
    </span>
  );
}
