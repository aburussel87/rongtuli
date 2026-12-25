/* Copied from frontend/src/components/motion/tilt.ts by scripts/sync-shared.ts. Edit it there. */
import type { PointerEvent } from 'react';

const DEGREES = 7;

/** Spread on an element with the `tilt` class: it leans toward the mouse and catches the light there. */
export const tilt = {
  onPointerMove(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const box = el.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    el.style.setProperty('--tilt-x', `${((0.5 - y) * DEGREES).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${((x - 0.5) * DEGREES).toFixed(2)}deg`);
    el.style.setProperty('--light-x', `${(x * 100).toFixed(0)}%`);
    el.style.setProperty('--light-y', `${(y * 100).toFixed(0)}%`);
  },
  onPointerLeave(e: PointerEvent<HTMLElement>) {
    e.currentTarget.style.removeProperty('--tilt-x');
    e.currentTarget.style.removeProperty('--tilt-y');
  },
};
