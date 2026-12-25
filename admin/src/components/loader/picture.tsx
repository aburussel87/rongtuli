/* Copied from frontend/src/components/loader/picture.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef } from 'react';
import { runRibbon, silk } from '@/components/motion/ribbon';

const ROUND = 2600; // Milliseconds to go once round the sign.
const HAIRS = silk(22, 84);

/** Round an infinity sign, on and on. */
function infinity(now: number, w: number, h: number) {
  const t = (now / ROUND) * 2 * Math.PI;
  const k = 1 + Math.sin(t) ** 2;
  return { x: w * (0.5 + (0.41 * Math.cos(t)) / k), y: h * (0.5 + (0.62 * Math.sin(t) * Math.cos(t)) / k) };
}

/**
 * What every loader shows: the home page's ribbon of wet paint, here in fine silk hairs. It glides
 * round an infinity sign, twisting once on the way, and passes over itself in the middle.
 * To change the loading picture everywhere, change this file.
 */
export function Picture() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    return runRibbon(ref.current, {
      bristles: HAIRS,
      hand: infinity,
      angle: (now) => Math.PI / 2 - (now / ROUND) * 2 * Math.PI,
      gap: 9,
      size: (w) => w / 640,
      grip: 2.4,
      length: 118,
      stillLength: 160,
    });
  }, []);
  return <canvas ref={ref} aria-hidden className="block h-full w-full" />;
}
