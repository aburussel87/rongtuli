'use client';
import { Field } from '@/components/ui';
import type { MarkCorner, Watermark } from '@/lib/types';
import { ChoiceRow } from './choice-row';
import { QUALITY, SIZE, validSize, type PictureSettings } from './picture-settings';

const MARKS: { value: Watermark; label: string; hint: string }[] = [
  { value: 'NONE', label: 'None', hint: 'The picture alone.' },
  { value: 'SIGNATURE', label: 'Signature', hint: 'Your username and tulio.bd, small, in a corner. Can be cropped off.' },
  { value: 'CENTRE', label: 'Name across', hint: 'Your username, large and faint, across the middle. Hard to remove.' },
  { value: 'TILED', label: 'All over', hint: '“tulio · preview”, repeated. The strongest protection, and the most visible.' },
];
const STRENGTHS = [
  { value: 50, label: 'Light' },
  { value: 100, label: 'Normal' },
  { value: 160, label: 'Strong' },
];
const CORNERS: { value: MarkCorner; label: string }[] = [
  { value: 'TOP_LEFT', label: 'Top left' },
  { value: 'TOP_RIGHT', label: 'Top right' },
  { value: 'BOTTOM_LEFT', label: 'Bottom left' },
  { value: 'BOTTOM_RIGHT', label: 'Bottom right' },
];

/** Every picture setting by hand. */
export function CustomPicture({ settings: s, change }: { settings: PictureSettings; change: (to: Partial<PictureSettings>) => void }) {
  return (
    <div className="space-y-4 rounded-2xl p-4 ring-1 ring-line">
      <Field
        label="Size, longest side in pixels"
        htmlFor="displaySize"
        hint={validSize(s.displaySize) ? `A copy would print sharply up to about ${Math.round((s.displaySize / 200) * 2.54)} cm. Smaller protects better.` : `Choose ${SIZE.min} to ${SIZE.max}.`}
      >
        <div className="flex items-center gap-3">
          <input type="range" aria-label="Size" min={SIZE.min} max={SIZE.max} step={50} value={s.displaySize} onChange={(e) => change({ displaySize: Number(e.target.value) })} className="min-w-0 flex-1 accent-primary" />
          <input id="displaySize" className="field w-24" inputMode="numeric" maxLength={4} aria-invalid={!validSize(s.displaySize)} value={s.displaySize || ''} onChange={(e) => change({ displaySize: Number(e.target.value.replace(/\D/g, '')) })} />
        </div>
      </Field>
      <Field label={`Quality: ${s.displayQuality} of 100`} htmlFor="displayQuality" hint="Lower makes a smaller file with less detail, which is worth less to someone copying it.">
        <input id="displayQuality" type="range" min={QUALITY.min} max={QUALITY.max} value={s.displayQuality} onChange={(e) => change({ displayQuality: Number(e.target.value) })} className="w-full accent-primary" />
      </Field>
      <div>
        <ChoiceRow label="Watermark" options={MARKS} value={s.watermark} onChange={(v) => change({ watermark: v })} />
        <p className="hint">{MARKS.find((m) => m.value === s.watermark)?.hint}</p>
      </div>
      {s.watermark !== 'NONE' && <ChoiceRow label="How strong it looks" options={STRENGTHS} value={s.markStrength} onChange={(v) => change({ markStrength: v })} />}
      {s.watermark === 'SIGNATURE' && <ChoiceRow label="Corner" options={CORNERS} value={s.markCorner} onChange={(v) => change({ markCorner: v })} />}
    </div>
  );
}
