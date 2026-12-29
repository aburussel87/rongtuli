/** Everything a payment can be for, and the handing over of a digital original. */
export const RECEIPT_KINDS = ['order', 'commission', 'plan', 'credits', 'promotion', 'transfer'] as const;
export type ReceiptKind = (typeof RECEIPT_KINDS)[number];

/** What only the printed page has, besides the rest of the receipt. */
export interface Printed {
  /** "Invoice", "Sales statement" or "Ownership record". */
  title: string;
  people: { role: string; lines: string[] }[];
  lines: { text: string; note: string | null; quantity: number; unit: string | null; amount: string | null }[];
}

/** A receipt in words, ready to lay out: on the website, in the app and as a PDF. Never stored. */
export interface Receipt {
  kind: ReceiptKind;
  id: string;
  /** "Payment receipt", "Sale receipt" or "Ownership receipt". */
  title: string;
  /** "Order T2612290001" */
  number: string;
  /** When it happened, in Bangladesh time. */
  at: string;
  /** When this copy was made. */
  madeAt: string;
  people: { role: string; name: string; username: string | null }[];
  lines: { text: string; note: string | null; amount: string | null }[];
  totals: { label: string; amount: string; strong?: boolean }[];
  facts: { label: string; value: string }[];
  /** Where the money or the ownership is now. */
  status: string;
  /** No real money moved. */
  test: boolean;
  /** For paper: a plain invoice in black and white. */
  printed: Printed;
}
