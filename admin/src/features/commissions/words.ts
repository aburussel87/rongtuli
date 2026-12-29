/** Null: from before there was a difference between a hard copy and a digital work. */
export type WorkForm = 'HARD_COPY' | 'DIGITAL' | null;

const FORM = { HARD_COPY: 'Hard copy', DIGITAL: 'Digital' };
export const formLabel = (form: WorkForm) => (form ? FORM[form] : 'Not said');

/** What the status alone doesn't say. Undefined: the status says it all. */
export function stateLabel(c: { status: string; form: WorkForm; incompleteAt: string | null; previewDeliveredAt: string | null }): string | undefined {
  if (c.incompleteAt && (c.status === 'IN_PROGRESS' || c.status === 'COLOUR_PASS')) return 'Incomplete';
  if (c.status !== 'FINAL_PREVIEW' || !c.form || c.previewDeliveredAt) return undefined;
  return c.form === 'HARD_COPY' ? 'On its way' : 'Changing owner';
}
