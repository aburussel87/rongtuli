/** Percentage of an amount in cents, rounded half-up to a whole cent. */
export const percentOf = (cents: number, percent: number): number => Math.round((cents * percent) / 100);

export const formatUsd = (cents: number): string =>
  `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
