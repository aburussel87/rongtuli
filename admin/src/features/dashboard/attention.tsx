'use client';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { mayOpen, NAV_LINKS } from '@/components/layout/nav-links';
import type { Staff } from '@/lib/auth';
import type { Dashboard } from '@/lib/use-dashboard';

const WORDS = { openReports: 'open reports', openDisputes: 'open cases', adsToReview: 'ads to review', artToCheck: 'artworks to check' };

/** The queues staff work through, each leading to its page. */
export function Attention({ me, numbers }: { me: Staff; numbers: Dashboard }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {NAV_LINKS.map((l) => {
        if (!l.count || !mayOpen(l, me)) return null;
        const n = numbers[l.count];
        return (
          <Link key={l.href} href={l.href} style={{ '--paint': l.paint } as CSSProperties} className="card paint group flex items-center gap-4 p-5 transition duration-300 hover:-translate-y-1">
            <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-2xl transition duration-300 group-hover:-rotate-6 group-hover:scale-105 ${n ? 'bg-(--paint) text-white' : 'bg-(--tint)/12 text-(--tint)'}`}>
              <l.Icon size={22} />
            </span>
            <span className="min-w-0">
              <span className="block text-3xl font-extrabold leading-none tracking-tight">{n}</span>
              <span className="mt-1 block text-sm text-muted">{WORDS[l.count]}</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
