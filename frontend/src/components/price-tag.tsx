import type { ReactNode } from 'react';

/**
 * What something costs. In the free period the usual price is crossed out in red with "Free" after it.
 * `usual` is the price as text, or empty when it is always free.
 */
export function PriceTag({ usual, isFree, unit, className = '' }: { usual: ReactNode; isFree: boolean; unit?: string; className?: string }) {
  if (!usual) return <span className={className}>Free</span>;
  const price = (
    <>
      {usual}
      {unit && <span className="text-[0.7em] font-semibold text-muted"> {unit}</span>}
    </>
  );
  if (!isFree) return <span className={className}>{price}</span>;
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2.5 ${className}`}>
      {/* Drawn, not text-decoration: that would sit lower under the smaller unit. */}
      <s className="relative whitespace-nowrap font-semibold text-muted no-underline after:absolute after:-inset-x-0.5 after:top-1/2 after:h-0.5 after:rounded-full after:bg-[#dc2626]">
        <span className="sr-only">Usually </span>
        {price}
      </s>
      <span className="text-good">Free</span>
    </span>
  );
}
