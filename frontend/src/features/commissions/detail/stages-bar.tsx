'use client';
import type { CommissionDetail } from '@/lib/types';

export function StagesBar({ stages }: { stages: CommissionDetail['stages'] }) {
  const currentIndex = stages.findIndex((s) => s.state === 'current');
  const current = stages[currentIndex];
  return (
    <div>
      <ol className="flex min-w-0 gap-1.5 sm:gap-2" aria-label="Progress">
        {stages.map((s) => (
          <li key={s.label} className="min-w-0 flex-1" aria-current={s.state === 'current' ? 'step' : undefined}>
            <div
              className={`h-1.5 rounded-full ${
                s.state === 'done' ? 'bg-primary' : s.state === 'current' ? 'bg-primary/55' : s.state === 'stopped' ? 'bg-line' : 'bg-surface-2'
              }`}
            />
            <p className={`mt-1.5 hidden truncate text-xs sm:block ${s.state === 'current' ? 'font-bold text-ink' : 'text-muted'}`}>{s.label}</p>
          </li>
        ))}
      </ol>
      {/* Phones: one readable line instead of seven squeezed labels. */}
      {current && (
        <p className="mt-2 text-xs text-muted sm:hidden">
          Step {currentIndex + 1} of {stages.length}: <span className="font-bold text-ink">{current.label}</span>
        </p>
      )}
    </div>
  );
}
