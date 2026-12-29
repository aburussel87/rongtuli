import posting from '@/content/posting.json';

/** What the buyer ends up with. */
export type Form = 'HARD_COPY' | 'DIGITAL';
export const FORMS = posting.forms;
export const STEPS = posting.steps;
export const CLEAR = posting.clear;
export const TIPS = posting.tips as unknown as Record<Form, [label: string, line: string][]>;
export const formLabel = (form: Form | null | undefined) => (form ? FORMS[form].bar : null);
