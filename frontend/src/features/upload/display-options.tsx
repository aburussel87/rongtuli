'use client';
import { useState } from 'react';
import { CustomPicture } from './custom-picture';
import { PicturePreview } from './picture-preview';
import { PRESETS, presetOf, validSize, type PictureSettings } from './picture-settings';
import { VisitorPreview } from './preview/visitor-preview';
import type { UploadState } from './use-upload-form';

/** Size, compression, watermark and free download of the pictures visitors see. The artist's original is never sent. */
export function DisplayOptions({ upload }: { upload: UploadState }) {
  const { form, set, setForm, existingImages, files, locked } = upload;
  const paid = locked || form.digital.on;
  const [byHand, setByHand] = useState(false);
  const preset = presetOf(form);
  const custom = byHand || !preset;
  const fixed = !locked && existingImages.some((i) => i.adjustable === false);
  const first = existingImages[0];
  const source = first ? (first.adjustable === false ? null : { imageId: first.id }) : (files[0] ?? null);
  const change = (to: Partial<PictureSettings & { displayAsIs: boolean }>) => setForm((f) => ({ ...f, ...to }));
  const pick = (p: (typeof PRESETS)[number]) => {
    setByHand(false);
    change(p.settings);
  };
  const choices = [
    ...PRESETS.map((p) => ({ ...p, on: !custom && p === preset, pick: () => pick(p) })),
    { name: 'Custom', note: 'Choose everything yourself', on: custom, pick: () => setByHand(true) },
  ];
  return (
    <fieldset className="space-y-4 rounded-2xl bg-surface p-4 shadow-[var(--shadow-soft)]">
      <legend className="sr-only">How visitors see it</legend>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold">How visitors see it</h2>
          <p className="text-xs text-muted">{locked ? 'Visitors get a small copy. The original stays locked.' : 'Visitors get a copy made with these settings. You can change them any time.'}</p>
        </div>
        <VisitorPreview upload={upload} />
      </div>
      <label className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 transition ${form.displayAsIs ? 'bg-primary-soft ring-2 ring-primary' : 'ring-1 ring-line hover:bg-surface-2'}`}>
        <input type="checkbox" role="switch" className="mt-0.5 h-4 w-4 accent-primary" checked={form.displayAsIs} onChange={(e) => change({ displayAsIs: e.target.checked, ...(validSize(form.displaySize) ? {} : PRESETS[1].settings) })} />
        <span>
          <span className="block text-sm font-bold">Already compressed</span>
          <span className="block text-xs text-muted">My picture is ready. Show it as it is, with no watermark added.</span>
        </span>
      </label>
      {form.displayAsIs ? (
        paid && <p className="rounded-xl bg-primary-soft px-3 py-2 text-sm text-ink-2">Because the original is locked, visitors see your picture at no more than 1200 px. We add no watermark, so put your own on it if you want one.</p>
      ) : paid ? (
        <p className="rounded-xl bg-primary-soft px-3 py-2 text-sm text-ink-2">
          The original is locked, so visitors see a preview of at most 1200 px with a repeated watermark, and there is no free download. If you prepared a smaller or marked picture yourself, turn on “Already compressed”.
        </p>
      ) : (
        <>
          <div role="radiogroup" aria-label="Protection" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {choices.map((c) => (
              <button key={c.name} type="button" role="radio" aria-checked={c.on} onClick={c.pick} className={`rounded-2xl p-3 text-left transition ${c.on ? 'bg-primary-soft ring-2 ring-primary' : 'ring-1 ring-line hover:bg-surface-2'}`}>
                <span className="block text-sm font-bold">{c.name}</span>
                <span className="mt-0.5 block text-xs text-muted">{c.note}</span>
              </button>
            ))}
          </div>
          {custom && <CustomPicture settings={form} change={change} />}
        </>
      )}
      {(source || !first) && <PicturePreview source={source} settings={form} paid={paid} />}
      {!paid && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={form.freeDownload} onChange={(e) => set('freeDownload', e.target.checked)} />
          <span>
            Let visitors download it for free
            <span className="block text-xs text-muted">They get the picture as shown, never your original. Without this there is no download button and the picture has no link to open or save, but anyone can still take a screenshot.</span>
          </span>
        </label>
      )}
      {fixed && <p className="text-xs text-muted">A picture here was saved with its watermark before these settings existed, so it stays as it is. Upload it again to change it.</p>}
    </fieldset>
  );
}
