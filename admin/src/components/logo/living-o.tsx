/* Copied from frontend/src/components/logo/living-o.tsx by scripts/sync-shared.ts. Edit it there. */
const HAIRS = 17;
const TWIST = 90; // Degrees from the first hair to the last.

/** One of the five paints, or two next to each other melting together. */
function paint(at: number) {
  const i = Math.min(3, Math.floor(at));
  return `color-mix(in oklab, var(--paint-${i + 2}) ${Math.round((at - i) * 100)}%, var(--paint-${i + 1}))`;
}

/**
 * The loader's silk ribbon, closed into the letter o. Each hair is an oval, tilted a little more than the last:
 * together they weave over each other like a twisted ribbon, and stay centred while it turns.
 * Only turned by CSS, which costs next to nothing. As big as an o of the text around it.
 */
export function LivingO() {
  return (
    <span className="living-o">
      <svg viewBox="0 0 100 100" fill="none" strokeWidth={9}>
        {Array.from({ length: HAIRS }, (_, i) => {
          const at = i / (HAIRS - 1);
          return <ellipse key={i} cx={50} cy={50} rx={42.5} ry={31.5} transform={`rotate(${-at * TWIST} 50 50)`} style={{ stroke: paint(at * 4) }} />;
        })}
      </svg>
    </span>
  );
}
