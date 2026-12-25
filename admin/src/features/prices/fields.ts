import { count, percent } from '@/lib/pricing';
import { date, dollarsToCents, money } from '@/lib/format';
import type { AdminPricing } from './types';

export type PriceKey = Exclude<keyof AdminPricing, 'freeUntil' | 'revenue'>;
type Kind = 'money' | 'percent' | 'days' | 'months' | 'credits' | 'payer' | 'day';

export interface PriceField {
  key: PriceKey;
  label: string;
  kind: Kind;
  hint?: string;
  /** Limits, as typed. Mirrors backend/src/pricing/pricing.dto.ts. */
  min?: number;
  max?: number;
}

/** Everything on the Prices page. A new price needs a line here and in the API, nothing else. */
export const PRICE_SECTIONS: { title: string; note: string; fields: PriceField[] }[] = [
  {
    title: 'Artist plan',
    note: 'What an artist pays to keep work for sale. After the last paid day and the extra days, their listings are hidden until they pay.',
    fields: [
      { key: 'monthlyCents', label: 'Price a month', kind: 'money' },
      { key: 'freeMonths', label: 'Free at the start', kind: 'months', max: 24 },
      { key: 'graceDays', label: 'Extra days to pay', kind: 'days', min: 0, max: 60 },
      { key: 'launchedAt', label: 'Launch day', kind: 'day', hint: 'The free months count from here. While empty, nobody pays.' },
    ],
  },
  {
    title: 'Promotions and ads',
    note: 'Price for each day something is shown with a “Promoted” tag.',
    fields: [
      { key: 'artworkDayCents', label: 'Artwork, a day', kind: 'money' },
      { key: 'profileDayCents', label: 'Artist profile, a day', kind: 'money' },
      { key: 'jobDayCents', label: 'Job post, a day', kind: 'money' },
      { key: 'adDayCents', label: 'Company ad, a day', kind: 'money' },
    ],
  },
  {
    title: 'Tulio Protect',
    note: 'Fees on every sale and commission. Buyers and artists see them before paying. Sales already made keep their fees.',
    fields: [
      { key: 'protectFeeBps', label: 'Tulio’s fee', kind: 'percent', max: 30 },
      { key: 'protectFeePayer', label: 'Tulio’s fee is paid by', kind: 'payer' },
      { key: 'paymentFeeBps', label: 'Payment provider’s fee', kind: 'percent', max: 10, hint: 'bKash or other: passed on, not kept' },
      { key: 'paymentFeePayer', label: 'Provider’s fee is paid by', kind: 'payer' },
    ],
  },
  {
    title: 'Deadlines',
    note: 'How long each side has before Tulio moves on.',
    fields: [
      { key: 'autoConfirmDays', label: 'Silence counts as confirmed', kind: 'days', min: 1, max: 60, hint: 'After delivery' },
      { key: 'evidenceDays', label: 'To add evidence to a case', kind: 'days', min: 1, max: 60 },
      { key: 'decisionDays', label: 'For Tulio to decide a case', kind: 'days', min: 1, max: 60 },
    ],
  },
  {
    title: 'Applying for jobs',
    note: 'Artists spend credits to apply. At 0, applying is free and no packs are needed.',
    fields: [{ key: 'creditsPerApplication', label: 'Credits for one application', kind: 'credits', max: 100 }],
  },
];

export const PRICE_FIELDS = PRICE_SECTIONS.flatMap((s) => s.fields);

/** What the API sends, as it is typed into the form. */
export function toText({ kind, key }: PriceField, prices: AdminPricing): string {
  const v = prices[key];
  if (v === null) return '';
  if (kind === 'money' || kind === 'percent') return String(Number(v) / 100);
  return kind === 'day' ? String(v).slice(0, 10) : String(v);
}

/** What was typed, as the API wants it. Undefined when it makes no sense. */
export function fromText({ kind, min = 0, max = 100_000 }: PriceField, text: string): number | string | null | undefined {
  if (kind === 'payer') return text;
  if (kind === 'day') return text ? `${text}T00:00:00.000Z` : null;
  const hundredths = dollarsToCents(text);
  if (hundredths === undefined || hundredths < min * 100 || hundredths > max * 100) return undefined;
  if (kind === 'money' || kind === 'percent') return hundredths;
  return hundredths % 100 ? undefined : hundredths / 100;
}

/** For reading: "Free", "$5", "5%", "7 days". */
export function describe({ kind }: PriceField, value: unknown): string {
  if (kind === 'money') return value ? money(value as number) : 'Free';
  if (kind === 'percent') return value ? percent(value as number) : 'No fee';
  if (kind === 'payer') return value === 'BUYER' ? 'the buyer' : 'the artist';
  if (kind === 'day') return value ? date(value as string) : 'Not set';
  return count(value as number, kind.slice(0, -1));
}
