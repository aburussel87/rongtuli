import learn from '@/content/learn.json';
import type { Question } from '@/components/questions';
import { count, type Pricing } from '@/lib/pricing';

export type LearnSlug = keyof typeof learn;
export const LEARN_SLUGS = Object.keys(learn) as LearnSlug[];
export const lesson = (slug: LearnSlug) => ({ ...learn[slug], faq: learn[slug].faq as Question[] });

/** Fills in the days a buyer has, as set by staff. */
export const withDays = (text: string, p: Pricing) => text.replace('{days}', count(p.autoConfirmDays, 'day'));
