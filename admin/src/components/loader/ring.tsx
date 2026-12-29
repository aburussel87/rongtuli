/* Copied from frontend/src/components/loader/ring.tsx by scripts/sync-shared.ts. Edit it there. */
/**
 * What every loader shows: a fine ring with a tail that fades out, turning evenly. In the colour of the text
 * around it and as big as its box. To change the loading picture everywhere, change this file and loader.css.
 */
export const Ring = () => (
  <span className="ring-track" aria-hidden>
    <span className="ring-turn" />
  </span>
);
