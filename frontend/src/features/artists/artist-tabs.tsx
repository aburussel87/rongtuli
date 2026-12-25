'use client';
import Link from 'next/link';
import { date } from '@/lib/format';
import type { Profile } from '@/lib/types';

export function CommissionsTab({ p }: { p: Profile }) {
  return (
    <div className="card p-5 text-sm text-ink-2">
      <h2 className="h2 mb-2">How commissions work</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>You send a brief, references and how you'll use the piece.</li>
        <li>{p.displayName.split(' ')[0]} replies within {p.commissions.replyDays} days with a final quote.</li>
        <li>You accept the quote and pay. Tulio holds the money.</li>
        <li>You review a sketch: two rounds of changes are included.</li>
        <li>You confirm the finished piece: the artist is paid and you get the full-resolution file.</li>
      </ol>
      <Link href="/legal/commissions" className="link mt-3 inline-block">
        Cancellation and refund rules
      </Link>
    </div>
  );
}

export function AboutTab({ p }: { p: Profile }) {
  return (
    <div className="card space-y-2 p-5 text-sm">
      <p className="whitespace-pre-line text-ink-2">{p.bio || 'No bio yet.'}</p>
      {p.location && <p className="text-muted">Based in {p.location}</p>}
      <p className="text-muted">Member since {date(p.joinedAt)}</p>
    </div>
  );
}
