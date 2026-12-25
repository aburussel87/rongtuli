/* Copied from frontend/src/components/ui/back-link.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="link mb-4 inline-block text-sm">
      ← {children}
    </Link>
  );
}
