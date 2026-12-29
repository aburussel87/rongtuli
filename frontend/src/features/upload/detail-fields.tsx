'use client';
import { Field } from '@/components/ui';
import { CATEGORY_LABEL } from '@/lib/format';
import type { UploadState } from './use-upload-form';

const MEDIUMS = ['Gouache', 'Watercolour', 'Oil', 'Acrylic', 'Ink', 'Pencil', 'Charcoal', 'Risograph', 'Screen print', 'Linocut', 'Digital', 'Pixel art', 'Mixed media', 'Collage', 'Ceramic'];

export function DetailFields({ form, set }: Pick<UploadState, 'form' | 'set'>) {
  return (
    <>
      <Field label="Title" htmlFor="title">
        <input id="title" className="field" required minLength={2} maxLength={120} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Dusk Over the Salt Flats" />
      </Field>
      <Field label="Description" htmlFor="description">
        <textarea id="description" className="field" rows={4} maxLength={2000} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What went into it?" />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Medium" htmlFor="medium">
          <input id="medium" className="field" list="mediums" required minLength={2} maxLength={60} value={form.medium} onChange={(e) => set('medium', e.target.value)} placeholder="Gouache on panel" />
          <datalist id="mediums">
            {MEDIUMS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Field>
        <Field label="Size" htmlFor="size">
          <input id="size" className="field" maxLength={60} value={form.size} onChange={(e) => set('size', e.target.value)} placeholder="40 × 30 cm" />
        </Field>
        <Field label="Category" htmlFor="category">
          <select id="category" className="field" value={form.category} onChange={(e) => set('category', e.target.value)}>
            {Object.entries(CATEGORY_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Year" htmlFor="year">
          <input id="year" className="field" inputMode="numeric" pattern="\d{4}" value={form.year} onChange={(e) => set('year', e.target.value)} />
        </Field>
      </div>
      <Field label="Tags" htmlFor="tags" hint="Separate with commas. Up to 12.">
        <input id="tags" className="field" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="landscape, dusk, gouache" />
      </Field>
    </>
  );
}
