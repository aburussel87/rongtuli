import { toPaisa } from '@/lib/format';
import type { ListingType } from '@/lib/types';
import { settingsOf } from './picture-settings';
import type { UploadFields } from './form-state';

/** The listings to create or update. Throws a readable message when a price or name is missing. */
export function buildListings(form: UploadFields) {
  const listings: Record<string, unknown>[] = [];
  const need = (v: string | undefined, label: string) => {
    const c = toPaisa(v ?? '');
    if (c === undefined || c < 1000) throw new Error(`Enter a price of at least ৳10 for ${label}`);
    return c;
  };
  if (form.original.on) {
    listings.push({
      ...(form.original.id ? { id: form.original.id } : {}),
      type: 'ORIGINAL' as ListingType,
      name: 'Original, 1 of 1',
      details: form.size ? `${form.size} · 1 of 1` : '1 of 1',
      priceCents: need(form.original.price, 'the original'),
      shippingCents: toPaisa(form.original.shipping) ?? 0,
      ...(form.original.returnDays ? { returnDays: Number(form.original.returnDays) } : {}),
    });
  }
  if (form.prints.on) {
    for (const r of form.prints.rows) {
      if (!r.name.trim()) throw new Error('Give each print size a name, e.g. “Giclée print, A3”');
      listings.push({
        ...(r.id ? { id: r.id } : {}),
        type: 'PRINT',
        name: r.name.trim(),
        details: r.details.trim() || undefined,
        priceCents: need(r.price, r.name),
        shippingCents: toPaisa(r.shipping) ?? 0,
        ...(r.edition ? { editionSize: Number(r.edition) } : {}),
      });
    }
  }
  if (form.digital.on) {
    listings.push({
      ...(form.digital.id ? { id: form.digital.id } : {}),
      type: 'DIGITAL',
      name: 'Digital original, 1 of 1',
      details: form.digital.commercial ? 'Ownership and full-size file · commercial licence' : 'Ownership and full-size file · personal use',
      priceCents: need(form.digital.price, 'the digital artwork'),
      commercialLicence: form.digital.commercial,
    });
  }
  return listings;
}

export function toRequestBody(form: UploadFields, listings: Record<string, unknown>[]) {
  return {
    title: form.title,
    description: form.description || undefined,
    category: form.category,
    medium: form.medium,
    size: form.size || undefined,
    year: form.year ? Number(form.year) : undefined,
    tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    madeHow: form.madeHow,
    aiGenerated: form.aiGenerated,
    ...(form.aiGenerated ? {} : { humanMadeConfirmed: true }),
    licence: form.licence,
    ...(form.shipsFromPlace ? { shipsFromPlace: form.shipsFromPlace } : { shipsFrom: form.shipsFrom || undefined }),
    shippingDays: form.shippingDays || undefined,
    allowComments: form.allowComments,
    isMature: form.isMature,
    displayAsIs: form.displayAsIs,
    ...settingsOf(form),
    freeDownload: form.freeDownload,
    listings,
  };
}
