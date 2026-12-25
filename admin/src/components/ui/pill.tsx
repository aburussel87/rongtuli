/* Copied from frontend/src/components/ui/pill.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import type { ReactNode } from 'react';

const TONES: Record<string, string> = {
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-primary-soft text-primary',
  muted: 'bg-surface-2 text-muted',
  dark: 'bg-ink text-white',
};

export function Pill({ tone = 'muted', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`pill ${TONES[tone]}`}>{children}</span>;
}
