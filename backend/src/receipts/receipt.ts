/** Everything a payment can be for, and the handing over of a digital original. */
export const RECEIPT_KINDS = ['order', 'commission', 'plan', 'credits', 'promotion', 'transfer'] as const;
export type ReceiptKind = (typeof RECEIPT_KINDS)[number];

/** A receipt in words, ready to lay out: on the website, in the app and as a PDF. Never stored. */
export interface Receipt {
  kind: ReceiptKind;
  id: string;
  /** "Payment receipt", "Sale receipt" or "Ownership receipt". */
  title: string;
  /** "Order #14" */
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
}
