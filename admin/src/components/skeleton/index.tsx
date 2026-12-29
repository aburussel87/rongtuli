/* Copied from frontend/src/components/skeleton/index.tsx by scripts/sync-shared.ts. Edit it there. */
import { SHAPES, type Shape } from './shapes';

/*
 * What a page or a list looks like while it loads: grey shapes where its content will be.
 *   shapes.tsx    the shapes            skeleton.css  the light passing over them
 * Whole pages: components/layout/page-skeleton.tsx chooses the shapes by the address.
 * Edit it in frontend/ only. The admin panel copies it (admin/scripts/sync-shared.ts).
 */
export type { Shape };

/** `bleed`: from edge to edge of the page's box, for a profile's banner. */
export function Skeleton({ of, label = 'Loading', bleed = false, className = '' }: { of: Shape | Shape[]; label?: string; bleed?: boolean; className?: string }) {
  return (
    <div role="status" aria-label={label} className={`${bleed ? '-mx-4 sm:-mx-6' : ''} ${className}`}>
      <div aria-hidden className="skeleton loader-in">
        {[of].flat().map((shape) => {
          const Part = SHAPES[shape];
          return <Part key={shape} />;
        })}
      </div>
    </div>
  );
}
