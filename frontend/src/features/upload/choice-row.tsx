/** A few choices side by side, one of them picked. Wraps on a phone. */
export function ChoiceRow<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label}>
      <p className="label">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`min-h-10 rounded-2xl px-3 text-sm font-semibold transition ${value === o.value ? 'bg-primary text-white' : 'bg-surface-2 text-ink-2 hover:bg-primary-soft'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
