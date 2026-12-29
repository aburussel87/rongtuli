export type ReceiptKind = 'order' | 'commission' | 'plan' | 'credits' | 'promotion' | 'transfer';

/** A receipt in words. The API writes it new every time; nothing is stored. */
export interface Receipt {
  kind: ReceiptKind;
  id: string;
  title: string;
  number: string;
  at: string;
  madeAt: string;
  people: { role: string; name: string; username: string | null }[];
  lines: { text: string; note: string | null; amount: string | null }[];
  totals: { label: string; amount: string; strong?: boolean }[];
  facts: { label: string; value: string }[];
  status: string;
  test: boolean;
  printed: {
    title: string;
    people: { role: string; lines: string[] }[];
    lines: { text: string; note: string | null; quantity: number; unit: string | null; amount: string | null }[];
  };
}

export interface ReceiptRow {
  kind: ReceiptKind;
  id: string;
  title: string;
  /** Null for a change of owner: no money. */
  amountCents: number | null;
  incoming: boolean;
  at: string;
}
