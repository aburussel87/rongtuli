'use client';
import { useEffect, useState } from 'react';
import { AnswerCard, type Answer } from '@/components/painted/answer-card';
import { FORMS, type Form } from './words';

const ANSWERS: { form: Form; answer: Answer }[] = [
  { form: 'HARD_COPY', answer: { ...FORMS.HARD_COPY, scene: 'hand', paints: [5, 3] } },
  { form: 'DIGITAL', answer: { ...FORMS.DIGITAL, scene: 'digital', paints: [1, 3] } },
];

/** Hard copy or digital: the first question for a job and a commission. The answer floods with paint first. */
export function FormChoice({ onPick }: { onPick: (form: Form) => void }) {
  const [picked, setPicked] = useState<Form | null>(null);
  useEffect(() => {
    if (!picked) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => {
      setPicked(null);
      onPick(picked);
    }, still ? 0 : 520);
    return () => clearTimeout(timer);
    // Only a new answer starts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
      {ANSWERS.map(({ form, answer }, i) => (
        <AnswerCard key={form} answer={answer} note={answer.note} delay={250 + i * 350} picked={picked && picked === form} onPick={() => !picked && setPicked(form)} />
      ))}
    </div>
  );
}
