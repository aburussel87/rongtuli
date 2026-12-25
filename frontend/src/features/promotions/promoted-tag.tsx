'use client';
import Link from 'next/link';
import { Megaphone } from '@/components/icons';

/** Every paid placement carries this, so nobody takes it for a normal result. */
export function PromotedTag({ by }: { by?: string }) {
  return (
    <Link href="/legal/selling#promoted" className="inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink" title="Someone paid to show this here">
      <Megaphone size={14} className="shrink-0" />
      <span className="truncate">Promoted{by ? ` by ${by}` : ''}</span>
    </Link>
  );
}
