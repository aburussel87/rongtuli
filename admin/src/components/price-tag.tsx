/* Copied from frontend/src/components/price-tag.tsx by scripts/sync-shared.ts. Edit it there. */
import type { Cost } from '@/lib/pricing';

/**
 * What something costs. While it is lower than usual, or free, the usual price is crossed out in red before it.
 * `show` turns the number into text, such as `money`.
 */
export function PriceTag({ cost: { now, was }, show, unit, className = '' }: { cost: Cost; show: (n: number) => string; unit?: string; className?: string }) {
  const price = (n: number) => (
    <>
      {show(n)}
      {unit && <span className="text-[0.7em] font-semibold text-muted"> {unit}</span>}
    </>
  );
  const current = now ? price(now) : 'Free';
  if (!was) return <span className={className}>{current}</span>;
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2.5 ${className}`}>
      {/* Drawn, not text-decoration: that would sit lower under the smaller unit. */}
      <s className="relative whitespace-nowrap font-semibold text-muted no-underline after:absolute after:-inset-x-0.5 after:top-1/2 after:h-0.5 after:rounded-full after:bg-[#dc2626]">
        <span className="sr-only">Usually </span>
        {/* The unit follows the price that counts. */}
        {now ? show(was) : price(was)}
      </s>
      <span className={now ? 'whitespace-nowrap' : 'text-good'}>{current}</span>
    </span>
  );
}
