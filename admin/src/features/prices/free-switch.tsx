/** Sets one price free without changing it. */
export function FreeSwitch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={`${label}: free`} onClick={() => onChange(!on)} className="flex h-11 shrink-0 items-center gap-2 text-sm font-semibold">
      <span className={on ? 'text-good' : 'text-muted'}>Free</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${on ? 'bg-good' : 'bg-line'}`}>
        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}
