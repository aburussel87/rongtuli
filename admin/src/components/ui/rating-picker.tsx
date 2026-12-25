/* Copied from frontend/src/components/ui/rating-picker.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
export function RatingPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className={`text-3xl leading-none transition ${n <= value ? 'text-[#e2a314]' : 'text-line'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
