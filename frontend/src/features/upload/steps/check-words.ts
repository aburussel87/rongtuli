import type { ArtworkCheck } from '@/lib/site-settings';

const RULE = 'Saying no about AI-generated work breaks our rules and can lead to legal action.';

/** What happens to an upload before it is public, in words. */
export const CHECK_WORDS: Record<ArtworkCheck, { warning: string; answer: string; bar: string; button: string }> = {
  AUTO: { warning: RULE, answer: 'Public right away', bar: 'Public right away.', button: 'Publish' },
  STAFF: {
    warning: `If you say no, our team checks the artwork before it goes public. ${RULE}`,
    answer: 'Our team checks it first',
    bar: 'Our team checks it before it goes public.',
    button: 'Send for a check',
  },
  AI: {
    warning: `If you say no, an AI check looks at the artwork before it goes public, and our team when it isn’t sure. ${RULE}`,
    answer: 'A quick AI check comes first',
    bar: 'A quick AI check comes before it goes public.',
    button: 'Check and publish',
  },
};
