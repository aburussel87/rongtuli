'use client';
import { useState, type CSSProperties } from 'react';
import { tilt } from '@/components/motion/tilt';
import { PaintedScene } from './painted-scene';
import type { SceneName } from './scenes';
import './steps.css';

export interface Answer {
  label: string;
  note: string;
  scene: SceneName;
  /** The two paints its canvas is tinted with. */
  paints: [number, number];
}

/** An answer: a canvas with a painting, which floods with paint when it is picked. `picked` is null until one is. */
export function AnswerCard({ answer: a, note, delay, picked, onPick }: { answer: Answer; note: string; delay: number; picked: boolean | null; onPick: () => void }) {
  const [turn, setTurn] = useState(0);
  return (
    <button
      type="button"
      {...tilt}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setTurn((n) => n + 1)}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        // The keyboard has no pointer position: then the paint comes from the middle.
        if (e.detail) {
          e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
          e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
        }
        onPick();
      }}
      data-picked={picked ?? undefined}
      style={{ '--from': `var(--paint-${a.paints[0]})`, '--to': `var(--paint-${a.paints[1]})` } as CSSProperties}
      className="answer tilt card flex items-center text-left hover:shadow-[var(--shadow-pop)] focus-visible:ring-2 focus-visible:ring-primary sm:flex-col sm:items-stretch sm:text-center"
    >
      <span className="flood" aria-hidden />
      <span className="relative block w-[42%] shrink-0 self-stretch px-3 py-5 sm:w-full sm:px-10 sm:py-7">
        <PaintedScene name={a.scene} turn={turn} delay={delay} />
      </span>
      <span className="relative block min-w-0 flex-1 p-4 sm:p-5">
        <span className="block font-display text-lg font-bold leading-tight sm:text-xl">{a.label}</span>
        <span className="answer-note mt-1 block text-sm text-muted">{note}</span>
      </span>
    </button>
  );
}
