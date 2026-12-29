import type { Place } from '@/features/address/types';
import type { ArtworkDetail } from '@/lib/types';
import { DEFAULT_SETTINGS, settingsOf, type PictureSettings } from './picture-settings';

export interface PrintRow {
  id?: string;
  name: string;
  details: string;
  price: string;
  shipping: string;
  edition: string;
}

export interface UploadFields extends PictureSettings {
  title: string;
  description: string;
  category: string;
  medium: string;
  size: string;
  year: string;
  tags: string;
  madeHow: 'BY_HAND' | 'DIGITAL_BY_ME';
  aiGenerated: boolean;
  original: { on: boolean; id?: string; price: string; shipping: string; returnDays: string };
  prints: { on: boolean; rows: PrintRow[] };
  digital: { on: boolean; id?: string; price: string; commercial: boolean };
  licence: 'PERSONAL' | 'COMMERCIAL_ON_REQUEST' | 'COMMERCIAL';
  /** Text from before the address was chosen in steps. */
  shipsFrom: string;
  shipsFromPlace: Place | null;
  shippingDays: string;
  allowComments: boolean;
  isMature: boolean;
  freeDownload: boolean;
  /** Already compressed by the artist: shown as it is, and the picture settings don't count. */
  displayAsIs: boolean;
}

export const emptyPrint = (): PrintRow => ({ name: 'Giclée print, A3', details: 'Cotton rag paper · signed', price: '', shipping: '', edition: '50' });

const toTaka = (c: number | null | undefined) => (c === null || c === undefined ? '' : String(c / 100));

export function initialFields(): UploadFields {
  return {
    title: '',
    description: '',
    category: 'PAINTING',
    medium: '',
    size: '',
    year: String(new Date().getFullYear()),
    tags: '',
    madeHow: 'BY_HAND',
    aiGenerated: false,
    original: { on: false, price: '', shipping: '', returnDays: '' },
    prints: { on: false, rows: [emptyPrint()] },
    digital: { on: false, price: '', commercial: false },
    licence: 'PERSONAL',
    shipsFrom: '',
    shipsFromPlace: null,
    shippingDays: '',
    allowComments: true,
    isMature: false,
    ...DEFAULT_SETTINGS,
    freeDownload: false,
    displayAsIs: false,
  };
}

export function fromArtwork(a: ArtworkDetail): UploadFields {
  const original = a.listings.find((l) => l.type === 'ORIGINAL');
  const digital = a.listings.find((l) => l.type === 'DIGITAL');
  const prints = a.listings.filter((l) => l.type === 'PRINT');
  return {
    title: a.title,
    description: a.description ?? '',
    category: a.category,
    medium: a.medium,
    size: a.size ?? '',
    year: a.year ? String(a.year) : '',
    tags: a.tags.join(', '),
    madeHow: a.madeHow,
    aiGenerated: !!a.aiGenerated,
    original: { on: !!original, id: original?.id, price: toTaka(original?.priceCents), shipping: toTaka(original?.shippingCents), returnDays: original?.returnDays ? String(original.returnDays) : '' },
    prints: {
      on: prints.length > 0,
      rows: prints.length
        ? prints.map((p) => ({ id: p.id, name: p.name, details: p.details ?? '', price: toTaka(p.priceCents), shipping: toTaka(p.shippingCents), edition: p.editionSize ? String(p.editionSize) : '' }))
        : [emptyPrint()],
    },
    digital: { on: !!digital, id: digital?.id, price: toTaka(digital?.priceCents), commercial: digital?.commercialLicence ?? false },
    licence: a.licence,
    shipsFrom: a.shipsFrom ?? '',
    shipsFromPlace: a.shipsFromPlace ?? null,
    shippingDays: a.shippingDays ?? '',
    allowComments: a.allowComments,
    isMature: a.isMature,
    ...settingsOf(a),
    freeDownload: a.freeDownload,
    displayAsIs: a.displayAsIs,
  };
}
