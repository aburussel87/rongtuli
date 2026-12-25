/* Copied from frontend/src/components/logo/wordmark.tsx by scripts/sync-shared.ts. Edit it there. */
import { LivingO } from './living-o';

/** "tulio", with an o that never stands still. Takes the size, weight and colour of the text around it. */
export const Wordmark = () => (
  <span className="whitespace-nowrap">
    <span className="sr-only">tulio</span>
    <span aria-hidden>
      tuli
      <LivingO />
    </span>
  </span>
);
