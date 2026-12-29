import { Close, MapPin } from '@/components/icons';

/** Opens the map, and shows whether there is a pin. */
export function PinCard({ pinned, note, onOpen, onRemove }: { pinned: boolean; note: string; onOpen: () => void; onRemove: () => void }) {
  if (!pinned)
    return (
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line px-3 py-3 text-left transition hover:border-primary hover:bg-primary-soft/40">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <MapPin size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            Pin it on the map <span className="font-normal text-muted">(optional)</span>
          </span>
          <span className="block text-xs text-muted">Search, move the map or use your current location. It fills in the address too.</span>
        </span>
      </button>
    );
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-good-soft px-3 py-3 text-good">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-good text-surface">
        <MapPin size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Pinned on the map</p>
        <p aria-live="polite" className="truncate text-xs">
          {note}
        </p>
      </div>
      <button type="button" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-surface/60" onClick={onOpen}>
        Change
      </button>
      <button type="button" className="rounded-lg p-1.5 hover:bg-surface/60" aria-label="Remove pin" onClick={onRemove}>
        <Close size={16} />
      </button>
    </div>
  );
}
