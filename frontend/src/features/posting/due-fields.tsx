'use client';
import { Field } from '@/components/ui';
import { inDays } from './days';
import { WorkTime } from './time-bar';
import type { Form } from './words';

export const USUAL_DELIVERY_DAYS = '3';

/** For the artist: the day the buyer has it, how long delivery takes, and what that leaves for the work. */
export function DueFields({ id, form, due, delivery, onChange }: { id: string; form: Form | null; due: string; delivery: string; onChange: (v: { due?: string; delivery?: string }) => void }) {
  const hard = form === 'HARD_COPY';
  return (
    <>
      <div className={`grid gap-3 ${hard ? 'grid-cols-2' : ''}`}>
        <Field label={hard ? 'The buyer has it by' : 'Finished by'} htmlFor={`${id}-due`}>
          <input id={`${id}-due`} className="field" type="date" required min={inDays(1)} value={due} onChange={(e) => onChange({ due: e.target.value })} />
        </Field>
        {hard && (
          <Field label="Days for delivery" htmlFor={`${id}-delivery`}>
            <input id={`${id}-delivery`} className="field" type="number" inputMode="numeric" required min={0} max={60} value={delivery} onChange={(e) => onChange({ delivery: e.target.value })} />
          </Field>
        )}
      </div>
      <WorkTime due={due} deliveryDays={hard ? Number(delivery) || 0 : 0} />
    </>
  );
}
