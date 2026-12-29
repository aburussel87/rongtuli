import { useId } from 'react';
import './steps.css';

const UPLOAD = ['By hand?', 'AI?', 'Details'];
/** The paints of the dabs, for as many steps as there are. */
const DABS: Record<number, number[]> = { 3: [1, 3, 4], 4: [1, 2, 3, 4], 5: [1, 2, 3, 4, 5] };

/** Three to five steps as dabs of paint on one brushed line. `onGo` lets someone go back to a step they did. */
export function StepTrail({ at, steps = UPLOAD, onGo }: { at: number; steps?: string[]; onGo?: (step: number) => void }) {
  const paint = useId();
  const last = steps.length - 1;
  const x = (i: number) => 50 + i * 100;
  const line = `M50 20 ${steps.slice(1).map((_, i) => `C${x(i) + 30} 4 ${x(i) + 68} 36 ${x(i + 1)} 20`).join(' ')}`;
  return (
    <div className="mx-auto w-full" style={{ maxWidth: steps.length * 107 }} role="group" aria-label={`Step ${at + 1} of ${steps.length}: ${steps[at]}`}>
      <svg viewBox={`0 0 ${steps.length * 100} 40`} fill="none" strokeLinecap="round" className="block w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={paint} gradientUnits="userSpaceOnUse" x1="50" x2={x(last)} y1="0" y2="0">
            {[1, 2, 3, 4, 5].map((n, i) => (
              <stop key={n} offset={i / 4} stopColor={`var(--paint-${n})`} />
            ))}
          </linearGradient>
        </defs>
        <path d={line} stroke="var(--color-line)" strokeWidth={4} />
        <path className="trail-paint" d={line} stroke={`url(#${paint})`} strokeWidth={7} pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: 1 - Math.max(0.06, at / last) }} />
        {steps.map((_, i) => (
          <circle key={i} className="trail-dab" cx={x(i)} cy={20} r={i === at ? 13 : 8} fill={i <= at ? `var(--paint-${DABS[steps.length][i]})` : 'var(--color-surface-2)'} stroke={i <= at ? 'none' : 'var(--color-line)'} strokeWidth={3} />
        ))}
      </svg>
      <div className="grid text-center text-xs font-semibold" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) =>
          onGo && i < at ? (
            <button key={s} type="button" className="text-muted hover:text-primary hover:underline" onClick={() => onGo(i)}>
              {s}
            </button>
          ) : (
            <span key={s} aria-hidden className={i === at ? 'text-ink' : 'text-muted'}>
              {s}
            </span>
          ),
        )}
      </div>
    </div>
  );
}
