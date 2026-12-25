/** Percentage of an amount in paisa, rounded half-up to a whole paisa. */
export const percentOf = (cents: number, percent: number): number => Math.round((cents * percent) / 100);

/** Amounts are paisa (100 = ৳1). Same look as frontend/src/lib/money.ts. */
export const formatMoney = (cents: number): string =>
  `৳${(cents / 100).toLocaleString('en-IN', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
