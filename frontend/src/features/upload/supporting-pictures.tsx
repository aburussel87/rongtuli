import { Picture } from '@/components/picture';
import { Plus, Trash } from '@/components/icons';
import { MAX_SUPPORTING } from '@/lib/images';
import type { FormPicture } from './image-panel';

/** Four places next to the main picture. `ready`: there is a main picture. */
export function SupportingPictures({ pictures, ready, busy, onAdd }: { pictures: FormPicture[]; ready: boolean; busy: boolean; onAdd: () => void }) {
  const empty = Math.max(0, MAX_SUPPORTING - pictures.length);
  return (
    <section className="mt-4">
      <h2 className="flex items-baseline justify-between gap-3 text-sm font-bold">
        Supporting pictures
        <span className="text-xs font-normal text-muted">
          {pictures.length} of {MAX_SUPPORTING}
        </span>
      </h2>
      <p className="mt-1 text-xs text-muted">Optional: close-ups, work in progress, or the piece in a room.</p>
      <ul className="mt-3 grid grid-cols-4 gap-3">
        {pictures.map((p, i) => (
          <li key={p.key} className="min-w-0 text-center">
            <div className={`relative aspect-square overflow-hidden rounded-2xl shadow-[var(--shadow-soft)] ${p.fresh ? 'ring-2 ring-primary/50' : ''}`}>
              <Picture src={p.src} alt={`Supporting picture ${i + 1}`} className="h-full w-full object-cover" />
              <button type="button" onClick={p.remove} disabled={busy} className="absolute right-1 top-1 rounded-full bg-white/90 p-1.5 text-[#b4233a]" aria-label={`Remove supporting picture ${i + 1}`}>
                <Trash size={14} />
              </button>
            </div>
            {p.makeMain ? (
              <button type="button" onClick={p.makeMain} disabled={busy} className="link mt-1.5 text-xs">
                Make main
              </button>
            ) : (
              <span className="mt-1.5 block text-xs text-muted">New</span>
            )}
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={i} className="min-w-0">
            <button
              type="button"
              onClick={onAdd}
              disabled={!ready}
              aria-label="Add a supporting picture"
              className="flex aspect-square w-full items-center justify-center rounded-2xl border-2 border-dashed border-line text-muted transition enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-50"
            >
              <Plus size={20} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
