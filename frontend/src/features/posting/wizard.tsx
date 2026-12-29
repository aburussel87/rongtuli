'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { StepTrail } from '@/components/painted/step-trail';
import { Underline } from '@/components/painted/underline';
import { Busy } from '@/components/ui';

/** One question at a time: the painted trail, the question, and the way back and on. Enter goes on too. */
export function Wizard({
  steps, at, onStep, title, note, children, next, onNext, busy = false,
}: {
  steps: string[];
  at: number;
  onStep: (step: number) => void;
  title: string;
  note?: string;
  children: ReactNode;
  /** Words on the button. Without them the step goes on by itself. */
  next?: string;
  onNext?: () => void;
  busy?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  // The next question is read out, and the page starts at its top.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [at]);
  return (
    <div className="mx-auto max-w-3xl pb-4">
      <StepTrail at={at} steps={steps} onGo={onStep} />
      <form
        key={at}
        className="step-in mt-7 sm:mt-9"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) onNext?.();
        }}
      >
        <h1 ref={heading} tabIndex={-1} className="text-center font-display text-[1.75rem] font-bold leading-tight tracking-tight outline-none sm:text-[2.4rem]">
          {title}
        </h1>
        <Underline />
        {note && <p className="mx-auto mt-3 max-w-xl text-center text-sm text-ink-2 sm:text-base">{note}</p>}
        <div className="mt-6">{children}</div>
        {(at > 0 || next) && (
          <div className="mt-6 flex gap-3">
            {at > 0 && (
              <button type="button" className="btn btn-ghost h-12" disabled={busy} onClick={() => onStep(at - 1)}>
                Back
              </button>
            )}
            {next && (
              <button className="btn btn-primary h-12 min-w-0 flex-1 text-base" disabled={busy}>
                <Busy on={busy}>{next}</Busy>
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
