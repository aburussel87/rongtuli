import Link from 'next/link';

/** The reminder that is always there where two people make a deal. */
export function DealHere({ className = '' }: { className?: string }) {
  return (
    <p className={`text-[11.5px] text-muted ${className}`}>
      Deal and pay on Tulio only.{' '}
      <Link href="/legal/protect#off-platform" target="_blank" className="font-semibold text-primary hover:underline">
        Why
      </Link>
    </p>
  );
}
