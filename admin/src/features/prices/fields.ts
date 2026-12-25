import { count, percent } from '@/lib/pricing';
import { bdTime, fromBdInput, toBdInput } from '@/lib/bd-time';
import { toPaisa, money } from '@/lib/format';
import type { AdminPricing } from './types';

export type PriceKey = Exclude<keyof AdminPricing, 'isFree' | 'revenue'>;
type Kind = 'money' | 'percent' | 'days' | 'credits' | 'payer' | 'time';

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
    title: 'Free period',
    note: 'Between these two moments everything on Tulio is free: every price below is crossed out in red on the site, with “Free” beside it. It starts and ends by itself. Bangladesh time.',
    fields: [
      { key: 'freeFrom', label: 'Starts', kind: 'time' },
      { key: 'freeUntil', label: 'Ends', kind: 'time' },
    ],
  },
  {
    title: 'Artist plan',
    note: 'What an artist pays to upload and sell. Until they pay, they can’t upload and their listings are hidden.',
    fields: [
      { key: 'monthlyCents', label: 'Price a month', kind: 'money' },
      { key: 'graceDays', label: 'Extra days to pay', kind: 'days', min: 0, max: 60, hint: '0: selling pauses as soon as a payment is due' },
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

export const FREE_PERIOD = PRICE_SECTIONS[0]!;
export const PRICE_FIELDS = PRICE_SECTIONS.flatMap((s) => s.fields);

/** What the API sends, as it is typed into the form. */
export function toText({ kind, key }: PriceField, prices: AdminPricing): string {
  const v = prices[key];
  if (v === null) return '';
  if (kind === 'money' || kind === 'percent') return String(Number(v) / 100);
  return kind === 'time' ? toBdInput(String(v)) : String(v);
}

/** What was typed, as the API wants it. Undefined when it makes no sense. */
export function fromText({ kind, min = 0, max = 100_000 }: PriceField, text: string): number | string | null | undefined {
  if (kind === 'payer') return text;
  if (kind === 'time') return text ? fromBdInput(text) : null;
  const hundredths = toPaisa(text);
  if (hundredths === undefined || hundredths < min * 100 || hundredths > max * 100) return undefined;
  if (kind === 'money' || kind === 'percent') return hundredths;
  return hundredths % 100 ? undefined : hundredths / 100;
}

/** For reading: "Free", "৳500", "5%", "7 days". */
export function describe({ kind }: PriceField, value: unknown): string {
  if (kind === 'money') return value ? money(value as number) : 'Free';
  if (kind === 'percent') return value ? percent(value as number) : 'No fee';
  if (kind === 'payer') return value === 'BUYER' ? 'the buyer' : 'the artist';
  if (kind === 'time') return value ? bdTime(value as string) : 'Not set';
  return count(value as number, kind.slice(0, -1));
}

/** What is wrong with the free period as typed, if anything. */
export function periodProblem(from: unknown, until: unknown): string | undefined {
  if (!from !== !until) return 'Set both the start and the end of the free period, or clear both.';
  if (from && until && Date.parse(from as string) >= Date.parse(until as string)) return 'The free period must end after it starts.';
}
