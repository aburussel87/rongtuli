'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Shield } from '@/components/icons';

/** A line about where the money is, with a link to how Tulio Protect works. */
export function ProtectNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl bg-good-soft px-4 py-3 text-sm ${className}`}>
      <Shield size={20} className="mt-0.5 shrink-0 text-good" />
      <p className="min-w-0">
        <b className="text-good">Tulio Protect.</b> {children}{' '}
        <Link href="/legal/protect" className="link whitespace-nowrap">
          How it works
        </Link>
      </p>
    </div>
  );
}
