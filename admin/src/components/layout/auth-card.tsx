import type { ReactNode } from 'react';
import { BrandMark, Wordmark } from '@/components/logo';
import { Ambient } from './ambient';

/** Signing in and changing the password: one card in the middle of the screen. */
export function AuthCard({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Ambient />
      <div className="w-full max-w-[430px] rounded-[2rem] border border-line bg-surface/80 p-6 shadow-[var(--shadow-soft)] backdrop-blur-xl sm:p-9">
        <p className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight">
          <BrandMark size={34} />
          <Wordmark /> <span className="text-sm font-semibold tracking-normal text-muted">admin</span>
        </p>
        <h1 className="h2 mt-6">{title}</h1>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
        {children}
      </div>
    </div>
  );
}
