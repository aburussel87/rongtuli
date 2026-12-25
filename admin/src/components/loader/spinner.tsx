/* Copied from frontend/src/components/loader/spinner.tsx by scripts/sync-shared.ts. Edit it there. */
const SIGN = 'M12 12C9.5 8.5 7.8 7.5 6 7.5a4.5 4.5 0 0 0 0 9C7.8 16.5 9.5 15.5 12 12S16.2 7.5 18 7.5a4.5 4.5 0 0 1 0 9C16.2 16.5 14.5 15.5 12 12Z';

/** The small one, inside buttons and lines of text: the same infinity sign, in the text's own colour so it can be read on any button. */
export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span role="status" aria-label="Loading" className={`inline-block h-5 w-5 align-middle ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" className="h-full w-full" aria-hidden>
        <path d={SIGN} opacity={0.28} />
        <path d={SIGN} pathLength={1} strokeDasharray="0.35 0.65">
          <animate attributeName="stroke-dashoffset" dur="1.2s" repeatCount="indefinite" values="1;0" />
        </path>
      </svg>
    </span>
  );
}
