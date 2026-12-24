import type { ArtworkDetail, Watermark } from '@/lib/types';

export interface PrintRow {
  id?: string;
  name: string;
  details: string;
  price: string;
  shipping: string;
  edition: string;
}

/** Limits of the picture size, the same as in the API. */
export const MIN_DISPLAY_SIZE = 600;
export const MAX_DISPLAY_SIZE = 2000;

export interface UploadFields {
  title: string;
  description: string;
  category: string;
  medium: string;
  size: string;
  year: string;
  tags: string;
  madeHow: 'BY_HAND' | 'DIGITAL_BY_ME';
  confirmed: boolean;
  original: { on: boolean; id?: string; price: string; shipping: string; returnDays: string };
  prints: { on: boolean; rows: PrintRow[] };
  digital: { on: boolean; id?: string; price: string; commercial: boolean };
  licence: 'PERSONAL' | 'COMMERCIAL_ON_REQUEST' | 'COMMERCIAL';
  shipsFrom: string;
  shippingDays: string;
  allowComments: boolean;
  isMature: boolean;
  displaySize: string;
  watermark: Watermark;
  freeDownload: boolean;
}

export const emptyPrint = (): PrintRow => ({ name: 'Giclée print, A3', details: 'Cotton rag paper · signed', price: '', shipping: '', edition: '50' });

const toDollars = (c: number | null | undefined) => (c === null || c === undefined ? '' : String(c / 100));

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
    confirmed: false,
    original: { on: false, price: '', shipping: '', returnDays: '' },
    prints: { on: false, rows: [emptyPrint()] },
    digital: { on: false, price: '', commercial: false },
    licence: 'PERSONAL',
    shipsFrom: '',
    shippingDays: '',
    allowComments: true,
    isMature: false,
    displaySize: '1600',
    watermark: 'SIGNATURE',
    freeDownload: false,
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
    confirmed: true,
    original: { on: !!original, id: original?.id, price: toDollars(original?.priceCents), shipping: toDollars(original?.shippingCents), returnDays: original?.returnDays ? String(original.returnDays) : '' },
    prints: {
      on: prints.length > 0,
      rows: prints.length
        ? prints.map((p) => ({ id: p.id, name: p.name, details: p.details ?? '', price: toDollars(p.priceCents), shipping: toDollars(p.shippingCents), edition: p.editionSize ? String(p.editionSize) : '' }))
        : [emptyPrint()],
    },
    digital: { on: !!digital, id: digital?.id, price: toDollars(digital?.priceCents), commercial: digital?.commercialLicence ?? false },
    licence: a.licence,
    shipsFrom: a.shipsFrom ?? '',
    shippingDays: a.shippingDays ?? '',
    allowComments: a.allowComments,
    isMature: a.isMature,
    displaySize: String(a.displaySize),
    watermark: a.watermark,
    freeDownload: a.freeDownload,
  };
}
