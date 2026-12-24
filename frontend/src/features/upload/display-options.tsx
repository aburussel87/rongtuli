'use client';
import { Field } from '@/components/ui';
import type { Watermark } from '@/lib/types';
import { MAX_DISPLAY_SIZE, MIN_DISPLAY_SIZE } from './form-state';
import type { UploadState } from './use-upload-form';

const SIZES = [
  { px: 1000, label: 'Small' },
  { px: 1600, label: 'Standard' },
  { px: 2000, label: 'Large' },
];

const MARKS: { value: Watermark; label: string; hint: string }[] = [
  { value: 'NONE', label: 'None', hint: 'The picture alone.' },
  { value: 'SIGNATURE', label: 'Signature in the corner', hint: 'Your username and tulio.bd, small. Can be cropped off.' },
  { value: 'CENTRE', label: 'Name across the middle', hint: 'Your username, large and faint. Hard to remove.' },
  { value: 'TILED', label: 'Repeated all over', hint: 'The strongest protection, and the most visible.' },
];

/** Size, watermark and free download of the pictures visitors see. The full photo stays private. */
export function DisplayOptions({ form, set, existingImages }: Pick<UploadState, 'form' | 'set' | 'existingImages'>) {
  const px = Number(form.displaySize);
  const valid = px >= MIN_DISPLAY_SIZE && px <= MAX_DISPLAY_SIZE;
  const fixed = existingImages.some((i) => i.adjustable === false);
  return (
    <fieldset className="space-y-4 rounded-2xl bg-surface p-4 shadow-[var(--shadow-soft)]">
      <legend className="sr-only">How visitors see it</legend>
      <div>
        <h2 className="text-sm font-bold">How visitors see it</h2>
        <p className="text-xs text-muted">Upload your best photo. It stays private, and visitors get a copy made with these settings. You can change them any time.</p>
      </div>
      {form.digital.on ? (
        <p className="rounded-xl bg-primary-soft px-3 py-2 text-sm text-ink-2">
          With a paid download, visitors see a preview of at most 1200 px with a repeated watermark, and there is no free download. Your choices come back when you turn the paid download off.
        </p>
      ) : (
        <>
          <Field label="Picture size, longest side in pixels" htmlFor="displaySize" hint={valid ? `A copy would print sharply up to about ${Math.round((px / 200) * 2.54)} cm. Smaller protects better.` : `Choose ${MIN_DISPLAY_SIZE} to ${MAX_DISPLAY_SIZE}.`}>
            <div className="flex flex-wrap items-center gap-2">
              {SIZES.map((s) => (
                <button
                  key={s.px}
                  type="button"
                  aria-pressed={px === s.px}
                  onClick={() => set('displaySize', String(s.px))}
                  className={`h-11 rounded-2xl px-3 text-sm font-semibold transition ${px === s.px ? 'bg-primary text-white' : 'bg-surface-2 text-ink-2 hover:bg-primary-soft'}`}
                >
                  {s.label} <span className="font-normal opacity-80">{s.px}</span>
                </button>
              ))}
              <input id="displaySize" className="field w-24" inputMode="numeric" maxLength={4} aria-invalid={!valid} value={form.displaySize} onChange={(e) => set('displaySize', e.target.value.replace(/\D/g, ''))} />
            </div>
          </Field>
          <Field label="Watermark" htmlFor="watermark" hint={MARKS.find((m) => m.value === form.watermark)?.hint}>
            <select id="watermark" className="field" value={form.watermark} onChange={(e) => set('watermark', e.target.value as Watermark)}>
              {MARKS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={form.freeDownload} onChange={(e) => set('freeDownload', e.target.checked)} />
            <span>
              Let visitors download it for free
              <span className="block text-xs text-muted">They get the picture as shown, with its watermark, never your full photo. Without this there is no download button and the picture has no link to open or save, but anyone can still take a screenshot.</span>
            </span>
          </label>
        </>
      )}
      {fixed && <p className="text-xs text-muted">A picture here was saved with its watermark before these settings existed, so it stays as it is. Upload it again to change it.</p>}
    </fieldset>
  );
}
