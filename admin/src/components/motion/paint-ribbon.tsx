/* Copied from frontend/src/components/motion/paint-ribbon.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef } from 'react';
import { runRibbon } from './ribbon';

const REST = 1800; // Milliseconds without the mouse before the brush paints by itself again.

/** Wet paint that follows the mouse over the parent element, and paints by itself when left alone. */
export function PaintRibbon({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const area = canvas?.parentElement;
    if (!canvas || !area) return;
    let mouse = { x: 0, y: 0, at: -Infinity };
    const stop = runRibbon(canvas, {
      hand: (now, w, h) => (now - mouse.at < REST ? mouse : { x: w * (0.7 + 0.3 * Math.sin(now / 760)), y: h * (0.55 + 0.42 * Math.sin(now / 510 + 1)) }),
    });
    const onMove = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - box.left, y: e.clientY - box.top, at: performance.now() };
    };
    area.addEventListener('pointermove', onMove);
    return () => {
      stop();
      area.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
