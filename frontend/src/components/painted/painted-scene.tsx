'use client';
import { useEffect, useId, useRef } from 'react';
import { SCENES, type SceneName } from './scenes';

const LENGTH_MS = 1700;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** A small painting that a brush paints, and paints again when `turn` changes. */
export function PaintedScene({ name, turn, delay = 0 }: { name: SceneName; turn: number; delay?: number }) {
  const strokes = SCENES[name];
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const brush = useRef<SVGGElement>(null);
  const rough = useId();

  useEffect(() => {
    const els = paths.current.filter((p) => p !== null);
    const tip = brush.current!;
    const show = (i: number, t: number) => {
      const { dab, width } = strokes[i];
      els[i].style.visibility = t > 0 ? 'visible' : 'hidden';
      if (dab) els[i].style.strokeWidth = String(width * t);
      else els[i].style.strokeDashoffset = String(1 - t);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((_, i) => show(i, 1));
      return;
    }
    // Long strokes take longer, but not as much longer as they are.
    const lengths = els.map((p) => p.getTotalLength());
    const shares = lengths.map((l) => 6 + Math.sqrt(l));
    const total = shares.reduce((a, b) => a + b, 0);
    let frame = 0;
    let start = 0;
    const draw = (now: number) => {
      start ||= now + (turn ? 0 : delay);
      const done = Math.min(1, Math.max(0, (now - start) / LENGTH_MS)) * total;
      let before = 0;
      let at = -1;
      shares.forEach((share, i) => {
        const t = ease(Math.min(1, Math.max(0, (done - before) / share)));
        show(i, t);
        if (done > before && done < before + share) {
          at = i;
          const p = els[i].getPointAtLength(lengths[i] * t);
          tip.setAttribute('transform', `translate(${p.x} ${p.y})`);
          tip.style.setProperty('--wet', `var(--paint-${strokes[i].paint})`);
        }
        before += share;
      });
      tip.style.opacity = at < 0 ? '0' : '1';
      if (done < total) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [strokes, turn, delay]);

  return (
    <svg viewBox="0 0 240 150" aria-hidden className="h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Uneven edges, like bristles leave. */}
      <filter id={rough} filterUnits="userSpaceOnUse" x={-20} y={-20} width={280} height={190}>
        <feTurbulence type="fractalNoise" baseFrequency="0.035 0.4" numOctaves={2} seed={4} />
        <feDisplacementMap in="SourceGraphic" scale={name === 'hand' ? 7 : 2} />
      </filter>
      <g filter={`url(#${rough})`}>
        {strokes.map((s, i) => (
          <path
            key={i}
            ref={(el) => {
              paths.current[i] = el;
            }}
            d={s.d}
            pathLength={s.dab ? undefined : 1}
            stroke={`var(--paint-${s.paint})`}
            strokeWidth={s.width}
            strokeDasharray={s.dab ? undefined : '1 1'}
            style={{ visibility: 'hidden' }}
          />
        ))}
      </g>
      <g ref={brush} style={{ opacity: 0, transition: 'opacity 0.2s' }}>
        <path d="M17 -17 L44 -44" stroke="var(--color-ink)" strokeWidth={5} />
        <path d="M11 -11 L17 -17" stroke="var(--color-muted)" strokeWidth={9} strokeLinecap="butt" />
        <path d="M0 0 C-1 -7 3 -13 8 -14 L14 -8 C13 -3 7 1 0 0" fill="var(--wet)" />
      </g>
    </svg>
  );
}
