/* Copied from frontend/src/components/loader/spinner.tsx by scripts/sync-shared.ts. Edit it there. */
import { Ring } from './ring';

/** The small one, inside buttons and lines of text, in the text's own colour so it can be read on any button. */
export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span role="status" aria-label="Loading" className={`inline-block h-4 w-4 shrink-0 align-[-0.15em] ${className}`}>
      <Ring />
    </span>
  );
}
