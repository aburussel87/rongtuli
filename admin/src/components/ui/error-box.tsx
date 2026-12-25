/* Copied from frontend/src/components/ui/error-box.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef } from 'react';
import { useToast } from '@/lib/toast';

/** An error in its place on the page. When that place is scrolled out of sight above, it also pops up. */
export function ErrorBox({ error }: { error: unknown }) {
  const box = useRef<HTMLParagraphElement>(null);
  const toast = useToast();
  const message = !error ? '' : error instanceof Error ? error.message : String(error);
  useEffect(() => {
    // 72: the top bar covers this much.
    if (message && box.current && box.current.getBoundingClientRect().top < 72) toast(message, { tone: 'bad' });
  }, [error, message, toast]);
  if (!message) return null;
  return (
    <p ref={box} role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
      {message}
    </p>
  );
}
