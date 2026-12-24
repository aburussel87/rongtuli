'use client';
/** The short success beat between a correct code and the next page. */
export function SignedInNotice() {
  return (
    <div className="flex flex-col items-center py-10 text-center" aria-live="polite">
      <span className="flex h-16 w-16 animate-[pop_0.45s_ease-out] items-center justify-center rounded-full bg-good text-white shadow-[0_14px_30px_-10px_rgb(31_122_73/0.6)]">
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <p className="mt-4 text-lg font-extrabold">You&apos;re signed in</p>
      <p className="text-sm text-muted">Taking you there…</p>
    </div>
  );
}
