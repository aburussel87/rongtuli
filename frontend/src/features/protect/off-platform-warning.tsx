'use client';
import Link from 'next/link';
import { Alert } from '@/components/icons';
import { looksOffPlatform } from '@/lib/off-platform';

/** Appears while someone writes contact or payment details. It never stops them from sending. */
export function OffPlatformWarning({ text, className = '' }: { text: string; className?: string }) {
  if (!looksOffPlatform(text)) return null;
  return (
    <p role="status" className={`flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn ${className}`}>
      <Alert size={16} className="mt-px shrink-0" />
      <span>
        Keep the deal and the payment on Tulio. If you agree or pay elsewhere, Tulio can’t protect or refund you, and repeated attempts can close an account.{' '}
        <Link href="/legal/protect#off-platform" target="_blank" className="font-semibold underline">
          Why
        </Link>
      </span>
    </p>
  );
}
