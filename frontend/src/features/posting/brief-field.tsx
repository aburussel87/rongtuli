'use client';
import { useRef } from 'react';
import { Field } from '@/components/ui';
import { OffPlatformWarning } from '@/features/protect/off-platform-warning';
import { CLEAR, TIPS, type Form } from './words';

/** How much an artist can do with it: 0, 1 or 2. */
const clearness = (text: string) => (text.trim().length < 40 ? 0 : text.trim().length < 160 ? 1 : 2);

/** The description, with things to add at a tap, and a line that says how clear it is so far. */
export function BriefField({ id, label, form, value, onChange, max, min, placeholder }: { id: string; label: string; form: Form; value: string; onChange: (v: string) => void; max: number; min: number; placeholder: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const clear = clearness(value);
  const add = (line: string) => {
    const text = value.trimEnd();
    const next = `${text}${text && '\n'}${line}`;
    if (next.length > max) return;
    onChange(next);
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(next.length, next.length);
    });
  };
  return (
    <div className="space-y-3">
      <Field label={label} htmlFor={id}>
        <textarea ref={box} id={id} className="field" rows={7} required minLength={min} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-describedby={`${id}-clear`} />
      </Field>
      <div className="flex items-center gap-3" id={`${id}-clear`}>
        <span className="flex w-24 shrink-0 gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 flex-1 rounded-full transition-colors duration-500" style={{ background: value.trim() && i <= clear ? `var(--paint-${[5, 3, 4][clear]})` : 'var(--color-surface-2)' }} />
          ))}
        </span>
        <span className="text-xs text-muted">{CLEAR[clear]}</span>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Add to the description">
        {TIPS[form].map(([name, line]) => (
          <button key={name} type="button" className="chip" onClick={() => add(line)}>
            + {name}
          </button>
        ))}
      </div>
      <OffPlatformWarning text={value} />
    </div>
  );
}
