/* Copied from frontend/src/components/motion/paint-ribbon.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef } from 'react';

/** Bristles of one brush: each has one of the five paints and follows the hand a little differently. */
const BRISTLES = [
  { pull: 0.045, drag: 0.86, width: 58 },
  { pull: 0.055, drag: 0.85, width: 42 },
  { pull: 0.066, drag: 0.84, width: 29 },
  { pull: 0.078, drag: 0.83, width: 17 },
  { pull: 0.09, drag: 0.82, width: 8 },
];
const LENGTH = 90;
const REST = 1800; // Milliseconds without the mouse before the brush paints by itself again.

/** Wet paint that follows the mouse over the parent element, and paints by itself when left alone. */
export function PaintRibbon({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const area = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !area || !ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ratio = Math.min(2, devicePixelRatio);
    let [w, h, frame, clock] = [0, 0, 0, 0];
    let hand = { x: 0, y: 0, at: -Infinity };
    let paints: string[] = [];
    let bristles: { x: number; y: number; vx: number; vy: number; trail: [number, number][] }[] = [];

    const alone = (t: number) => ({ x: w * (0.7 + 0.3 * Math.sin(t / 760)), y: h * (0.55 + 0.42 * Math.sin(t / 510 + 1)) });
    const move = (t: number) => {
      const to = t - hand.at < REST ? hand : alone(t);
      bristles.forEach((b, i) => {
        const { pull, drag } = BRISTLES[i];
        b.vx = (b.vx + (to.x - b.x) * pull) * drag;
        b.vy = (b.vy + (to.y + (i - 2) * 14 - b.y) * pull) * drag;
        b.x += b.vx;
        b.y += b.vy;
        b.trail.push([b.x, b.y]);
        if (b.trail.length > LENGTH) b.trail.shift();
      });
    };
    const paint = () => {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      bristles.forEach(({ trail }, i) => {
        ctx.strokeStyle = paints[i];
        for (let p = 1; p < trail.length; p++) {
          ctx.lineWidth = BRISTLES[i].width * Math.sin((p / trail.length) * Math.PI * 0.8) + 0.5;
          ctx.beginPath();
          ctx.moveTo(...trail[p - 1]);
          ctx.lineTo(...trail[p]);
          ctx.stroke();
        }
      });
    };
    const tick = (now: number) => {
      // The same pace on a 60 Hz and a 120 Hz screen.
      if (now - clock > 14) {
        clock = now;
        move(now);
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    const size = new ResizeObserver(() => {
      [w, h] = [canvas.clientWidth, canvas.clientHeight];
      [canvas.width, canvas.height] = [w * ratio, h * ratio];
      const style = getComputedStyle(canvas);
      paints = BRISTLES.map((_, i) => style.getPropertyValue(`--paint-${i + 1}`));
      bristles = BRISTLES.map(() => ({ ...alone(0), vx: 0, vy: 0, trail: [] }));
      for (let t = 0; t < LENGTH * 16; t += 16) move(t);
      paint();
    });
    // Rests while it is off screen; the browser already pauses it in a hidden tab.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting && !still) frame = requestAnimationFrame(tick);
    });
    const onMove = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      hand = { x: e.clientX - box.left, y: e.clientY - box.top, at: performance.now() };
    };
    size.observe(canvas);
    seen.observe(canvas);
    area.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      area.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
