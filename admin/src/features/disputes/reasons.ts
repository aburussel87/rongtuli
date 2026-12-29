/* Copied from frontend/src/features/disputes/reasons.ts by scripts/sync-shared.ts. Edit it there. */
export type CaseKind = 'NOT_AS_AGREED' | 'NOT_DELIVERED' | 'BREAKS_RULES' | 'OTHER';

type Reason = { kind: CaseKind; label: string; hint: string };

export const CASE_REASONS: Record<'buyer' | 'seller', Reason[]> = {
  buyer: [
    { kind: 'NOT_AS_AGREED', label: 'Not what we agreed', hint: 'Different from the listing or the brief, damaged, or the wrong item' },
    { kind: 'NOT_DELIVERED', label: 'Not delivered', hint: 'The date passed and the artist doesn’t answer' },
    { kind: 'BREAKS_RULES', label: 'Breaks Tulio’s rules', hint: 'AI-generated without saying so, or copied from someone else' },
    { kind: 'OTHER', label: 'Something else', hint: 'Explain it below' },
  ],
  seller: [
    { kind: 'OTHER', label: 'The buyer won’t confirm', hint: 'You delivered what was agreed, and they refuse to release the payment' },
    { kind: 'NOT_AS_AGREED', label: 'They ask for more than agreed', hint: 'Extra work that isn’t in the brief or the listing' },
  ],
};

export const CASE_LABEL: Record<CaseKind, string> = {
  NOT_AS_AGREED: 'Not as agreed',
  NOT_DELIVERED: 'Not delivered',
  BREAKS_RULES: 'Breaks the rules',
  OTHER: 'Other problem',
};
