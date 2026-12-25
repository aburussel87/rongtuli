import { count, percent, type Charges } from '@/lib/pricing';
import { bdTime, fromBdInput, toBdInput } from '@/lib/bd-time';
import { toPaisa, money } from '@/lib/format';
import type { AdminPricing } from './types';

type ChargeKey = keyof Charges;
/** "jobDayCents" is a price, "compare.jobDayCents" what is crossed out beside it, "free.jobDayCents" its Free switch. */
export type PriceKey = Exclude<keyof AdminPricing, 'isFree' | 'revenue' | 'free' | 'compare'> | `compare.${ChargeKey}` | `free.${ChargeKey}`;
type Kind = 'money' | 'percent' | 'days' | 'credits' | 'payer' | 'time' | 'free';

export interface PriceField {
  key: PriceKey;
  label: string;
  kind: Kind;
  hint?: string;
  /** Limits, as typed. Mirrors backend/src/pricing/pricing.dto.ts. */
  min?: number;
  max?: number;
  /** After the price on the site: "a day". */
  unit?: string;
}

/** A price that can be free on its own and have a compare price. */
export interface ChargeField extends PriceField {
  key: ChargeKey;
  kind: 'money' | 'percent' | 'credits';
}

/** Everything on the Prices page. A new price needs a line here and in the API, nothing else. */
export const PRICE_SECTIONS: { title: string; note: string; charges?: ChargeField[]; fields?: PriceField[] }[] = [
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
    note: 'What an artist pays for more than 5 artworks, commissions and job applications. Without it they keep 5 artworks they choose.',
    charges: [{ key: 'monthlyCents', label: 'Artist plan, a month', kind: 'money', unit: 'a month' }],
    fields: [
      { key: 'graceDays', label: 'Extra days to pay', kind: 'days', min: 0, max: 60, hint: '0: the free plan starts as soon as a payment is due' },
    ],
  },
  {
    title: 'Promotions and ads',
    note: 'Price for each day something is shown with a “Promoted” tag.',
    charges: [
      { key: 'artworkDayCents', label: 'Artwork, a day', kind: 'money', unit: 'a day' },
      { key: 'profileDayCents', label: 'Artist profile, a day', kind: 'money', unit: 'a day' },
      { key: 'jobDayCents', label: 'Job post, a day', kind: 'money', unit: 'a day' },
      { key: 'adDayCents', label: 'Company ad, a day', kind: 'money', unit: 'a day' },
    ],
  },
  {
    title: 'Tulio Protect',
    note: 'Fees on every sale and commission. Buyers and artists see them before paying. Sales already made keep their fees.',
    charges: [
      { key: 'protectFeeBps', label: 'Tulio’s fee', kind: 'percent', max: 30 },
      { key: 'paymentFeeBps', label: 'Payment provider’s fee', kind: 'percent', max: 10, hint: 'bKash or other: passed on, not kept' },
    ],
    fields: [
      { key: 'protectFeePayer', label: 'Tulio’s fee is paid by', kind: 'payer' },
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
    charges: [{ key: 'creditsPerApplication', label: 'Credits for one application', kind: 'credits', max: 100 }],
  },
];

export const FREE_PERIOD = PRICE_SECTIONS[0]!;
export const PERIOD_FIELDS = FREE_PERIOD.fields!;
const CHARGES = PRICE_SECTIONS.flatMap((s) => s.charges ?? []);

export const compareField = (f: ChargeField): PriceField => ({ ...f, key: `compare.${f.key}`, label: `${f.label}: compare price`, hint: undefined });
export const freeField = (f: ChargeField): PriceField => ({ key: `free.${f.key}`, label: `${f.label}: free`, kind: 'free' });

export const PRICE_FIELDS: PriceField[] = PRICE_SECTIONS.flatMap((s) => [
  ...(s.charges ?? []).flatMap((c) => [c, compareField(c), freeField(c)]),
  ...(s.fields ?? []),
]);

const isCompare = (key: PriceKey) => key.startsWith('compare.');

/** A field's value in what the API sends. */
export function valueIn(prices: AdminPricing, key: PriceKey): unknown {
  const [group, name] = key.split('.') as ['free' | 'compare', ChargeKey | undefined];
  return name ? prices[group][name] : prices[key as keyof AdminPricing];
}

/** The changed values as the API wants them: { jobDayCents: 3000, compare: { jobDayCents: 7000 } } */
export function toBody(changes: { key: PriceKey; value: unknown }[]) {
  const body: Record<string, unknown> = {};
  for (const { key, value } of changes) {
    const [group, name] = key.split('.') as [string, string | undefined];
    if (name) body[group] = { ...(body[group] as object), [name]: value };
    else body[key] = value;
  }
  return body;
}

/** What the API sends, as it is typed into the form. */
export function toText({ kind, key }: PriceField, prices: AdminPricing): string {
  const v = valueIn(prices, key);
  if (v === null || (isCompare(key) && !v)) return '';
  if (kind === 'money' || kind === 'percent') return String(Number(v) / 100);
  return kind === 'time' ? toBdInput(String(v)) : String(v);
}

/** What was typed, as the API wants it. Undefined when it makes no sense. */
export function fromText({ key, kind, min = 0, max = 100_000 }: PriceField, text: string): number | string | boolean | null | undefined {
  if (kind === 'free') return text === 'true';
  if (isCompare(key) && !text.trim()) return 0;
  if (kind === 'payer') return text;
  if (kind === 'time') return text ? fromBdInput(text) : null;
  const hundredths = toPaisa(text);
  if (hundredths === undefined || hundredths < min * 100 || hundredths > max * 100) return undefined;
  if (kind === 'money' || kind === 'percent') return hundredths;
  return hundredths % 100 ? undefined : hundredths / 100;
}

/** For reading: "Free", "৳500", "5%", "7 days". */
export function describe({ key, kind }: PriceField, value: unknown): string {
  if (kind === 'free') return value ? 'On' : 'Off';
  if (isCompare(key) && !value) return 'None';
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

/** The first charge whose compare price isn't higher than its price, in words. */
export function compareProblem(valueOf: (key: PriceKey) => unknown): string | undefined {
  const wrong = CHARGES.find(({ key }) => lowCompare(valueOf(key), valueOf(`compare.${key}`)));
  return wrong && `${wrong.label}: the compare price must be higher than the price.`;
}
export const lowCompare = (price: unknown, compare: unknown) => Number(compare) > 0 && Number(compare) <= Number(price);
