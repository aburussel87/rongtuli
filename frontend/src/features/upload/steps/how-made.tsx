'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Alert, Brush, Shield, Tag } from '@/components/icons';
import { AnswerCard, type Answer } from '@/components/painted/answer-card';
import { StepTrail } from '@/components/painted/step-trail';
import { Underline } from '@/components/painted/underline';
import { useArtworkCheck, type ArtworkCheck } from '@/lib/site-settings';
import type { UploadFields } from '../form-state';
import { CHECK_WORDS } from './check-words';

export type Origin = Pick<UploadFields, 'madeHow' | 'aiGenerated'>;

interface Question {
  title: string;
  note: string;
  yes: Answer;
  no: Answer;
}
const HAND: Question = {
  title: 'Did you make it by hand?',
  note: 'With paint, a brush, a pencil, clay or anything else physical.',
  yes: { label: 'Yes, by hand', note: 'It exists as a real piece', scene: 'hand', paints: [5, 3] },
  no: { label: 'No, it’s digital', note: 'Made on a computer, tablet or phone', scene: 'digital', paints: [1, 3] },
};
const AI: Question = {
  title: 'Is it AI-generated?',
  note: 'Answer yes if AI made all of it or any part of it.',
  yes: { label: 'Yes, it’s AI-generated', note: 'Labelled “AI-generated”, and public right away', scene: 'ai', paints: [2, 5] },
  no: { label: 'No, I made it myself', note: '', scene: 'mine', paints: [1, 4] },
};

/** The first steps of an upload: by hand or digital, and for digital work whether AI made it. */
export function HowMade({ onDone, onCancel }: { onDone: (origin: Origin) => void; onCancel?: () => void }) {
  const [digital, setDigital] = useState(false);
  const [picked, setPicked] = useState<Answer | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const words = CHECK_WORDS[useArtworkCheck()];
  const q = digital ? AI : HAND;
  // The next question is read out, and the keyboard continues from it.
  useEffect(() => {
    if (digital) heading.current?.focus({ preventScroll: true });
  }, [digital]);

  const next = (yes: boolean) => {
    setPicked(null);
    if (digital) onDone({ madeHow: 'DIGITAL_BY_ME', aiGenerated: yes });
    else if (yes) onDone({ madeHow: 'BY_HAND', aiGenerated: false });
    else setDigital(true);
  };
  const latest = useRef(next);
  useEffect(() => {
    latest.current = next;
  });
  // The answer floods with paint first.
  useEffect(() => {
    if (!picked) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => latest.current(picked.label === q.yes.label), still ? 0 : 520);
    return () => clearTimeout(timer);
  }, [picked, q]);

  const back = digital ? () => setDigital(false) : onCancel;
  return (
    <div className="mx-auto max-w-3xl pb-4">
      <StepTrail at={digital ? 1 : 0} />
      <section key={q.title} className="step-in mt-7 text-center sm:mt-10">
        <h2 ref={heading} tabIndex={-1} className="font-display text-[1.75rem] font-bold leading-tight tracking-tight outline-none sm:text-[2.6rem]">
          {q.title}
        </h2>
        <Underline />
        <p className="mt-3 text-sm text-ink-2 sm:text-base">{q.note}</p>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
          {[q.yes, q.no].map((a, i) => (
            <AnswerCard key={a.label} answer={a} note={a.note || words.answer} delay={250 + i * 350} picked={picked && picked === a} onPick={() => !picked && setPicked(a)} />
          ))}
        </div>
        {digital && (
          <p className="mx-auto mt-6 flex max-w-2xl items-start gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-left text-sm text-warn">
            <Alert size={20} className="mt-px shrink-0" />
            <span>{words.warning}</span>
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-4 text-sm">
          {back && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={back} disabled={!!picked}>
              {digital ? 'Back' : 'Keep my answer'}
            </button>
          )}
          <Link href="/legal/ai" className="link" target="_blank">
            AI policy
          </Link>
        </div>
      </section>
    </div>
  );
}

/** The answer, above the form, and what it means for publishing. */
export function OriginBar({ origin, checked, check, onChange }: { origin: Origin; checked: boolean; check: ArtworkCheck; onChange: () => void }) {
  const waits = check === 'AUTO' ? (checked ? 'New pictures can be checked again.' : '') : CHECK_WORDS[check].bar;
  const { Icon, title, note } =
    origin.madeHow === 'BY_HAND'
      ? { Icon: Brush, title: 'Made by hand', note: waits }
      : origin.aiGenerated
        ? { Icon: Tag, title: 'Digital, AI-generated', note: 'It gets an “AI-generated” label.' }
        : { Icon: Shield, title: 'Digital, made by you', note: waits };
  return (
    <div className="mb-5 flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
      <span className="shrink-0 text-primary">
        <Icon size={20} />
      </span>
      <p className="min-w-0 flex-1">
        <b>{title}.</b> <span className="text-ink-2">{note}</span>
      </p>
      <button type="button" className="btn btn-soft btn-sm shrink-0" onClick={onChange}>
        Change
      </button>
    </div>
  );
}
