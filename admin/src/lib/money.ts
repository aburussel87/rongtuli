/* Copied from frontend/src/lib/money.ts by scripts/sync-shared.ts. Edit it there. */
/** Tulio's currency. Amounts are whole paisa everywhere (100 = ৳1); fields called "…Cents" hold paisa. */
export const TAKA = '৳';

/** "৳1,20,000" for whole taka, "৳12.50" otherwise. Grouped in lakh, as in Bangladesh. */
export function money(paisa: number | null | undefined, opts: { exact?: boolean } = {}): string {
  if (paisa === null || paisa === undefined) return '—';
  const digits = opts.exact || paisa % 100 !== 0 ? 2 : 0;
  return `${TAKA}${(paisa / 100).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** What someone typed in taka, as paisa. Undefined when it isn't a number. */
export const toPaisa = (value: string): number | undefined => {
  const n = Number(value.replace(/[৳,\s]/g, ''));
  return Number.isFinite(n) && value.trim() !== '' ? Math.round(n * 100) : undefined;
};
