import { Field } from '@/components/ui';
import type { PriceField } from './fields';

const UNIT = { money: '৳', percent: '%', days: 'days', credits: 'credits', free: '' };

/** One price, in the unit staff think in. */
export function PriceInput({ field, value, changed, wrong, wrongNote, placeholder, onChange }: {
  field: PriceField;
  value: string;
  changed: boolean;
  wrong: boolean;
  /** Instead of the limits. */
  wrongNote?: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  const { kind, key, label, hint, min = 0, max } = field;
  const id = `price-${key}`;
  if (kind === 'payer')
    return (
      <div className="min-w-0">
        <p className="label">{label}</p>
        <div role="radiogroup" aria-label={label} className="flex h-11 rounded-2xl bg-surface-2 p-1">
          {[['BUYER', 'Buyer'], ['SELLER', 'Artist']].map(([v, name]) => (
            <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={`flex-1 rounded-xl text-sm font-semibold transition ${value === v ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}>
              {name}
            </button>
          ))}
        </div>
        {changed && <p className="hint text-primary">Not saved yet</p>}
      </div>
    );
  const note = wrong ? <span className="text-bad">{wrongNote ?? `From ${min} to ${max ?? '100,000'}`}</span> : changed ? <span className="text-primary">Not saved yet</span> : (hint ?? (kind === 'money' && value && Number(value) === 0 ? 'Free' : undefined));
  return (
    <Field label={label} htmlFor={id} hint={note}>
      {kind === 'time' ? (
        <input id={id} type="datetime-local" className="field" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <span className="relative block">
          {kind === 'money' && <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted">৳</span>}
          <input id={id} inputMode="decimal" placeholder={placeholder} autoComplete="off" aria-invalid={wrong} className={`field ${kind === 'money' ? 'pl-8' : 'pr-20'} ${wrong ? 'ring-2 ring-bad/50' : ''}`} value={value} onChange={(e) => onChange(e.target.value)} />
          {kind !== 'money' && <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted">{UNIT[kind]}</span>}
        </span>
      )}
    </Field>
  );
}
