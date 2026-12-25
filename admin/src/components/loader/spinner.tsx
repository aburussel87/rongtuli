/* Copied from frontend/src/components/loader/spinner.tsx by scripts/sync-shared.ts. Edit it there. */
/** The small one, inside buttons and lines of text: a brush stroke in the text's own colour. */
export function Spinner({ className = '' }: { className?: string }) {
  const stroke = 'M3 15C6 7 10 7 11 12S16 18 20 9';
  return (
    <span role="status" aria-label="Loading" className={`inline-block h-5 w-5 align-middle ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" className="h-full w-full" aria-hidden>
        <path d={stroke} opacity={0.25} />
        <path d={stroke} pathLength={1} strokeDasharray="1 2" strokeDashoffset={1.02}>
          <animate attributeName="stroke-dashoffset" dur="1.3s" repeatCount="indefinite" values="1.02;0;0;-1" keyTimes="0;0.5;0.6;1" />
        </path>
      </svg>
    </span>
  );
}
