import type { Printed, Receipt } from './receipt';

/** What a sale knows and the slip on the screen leaves out. */
export interface Extra {
  shipTo?: string[] | null;
  /** One for each line of the receipt. */
  lines?: { note: string | null; quantity: number; unit: string }[];
}

const TITLES: Record<string, string> = { 'Payment receipt': 'Invoice', 'Sale receipt': 'Sales statement', 'Ownership receipt': 'Ownership record' };
const ROLES: Record<string, string> = { 'Paid by': 'Billed to' };

/** The same receipt, worded for the printed page. */
export const printedOf = (r: Pick<Receipt, 'title' | 'people' | 'lines'>, { shipTo, lines }: Extra = {}): Printed => ({
  title: TITLES[r.title] ?? r.title,
  people: [
    ...r.people.map((p) => ({ role: ROLES[p.role] ?? p.role, lines: p.username ? [p.name, `@${p.username}`] : [p.name] })),
    ...(shipTo ? [{ role: 'Shipped to', lines: shipTo }] : []),
  ],
  lines: r.lines.map((l, i) => ({ text: l.text, amount: l.amount, note: l.note, quantity: 1, unit: l.amount, ...lines?.[i] })),
});
