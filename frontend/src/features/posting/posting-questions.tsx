import Link from 'next/link';
import { Questions } from '@/components/questions';
import { lesson } from '@/features/learn/content';

/** The questions people have before they post or send. The guide has all of them. */
const ASKED = ['When do I pay, and when does the artist get it?', 'How is the time counted?', 'What if it isn’t finished in time?', 'How does a case work?', 'Can I cancel?'];

export const PostingQuestions = () => (
  <section>
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="h2">Good to know</h2>
      <Link href="/learn/jobs" target="_blank" className="link text-sm">
        How it all works
      </Link>
    </div>
    <Questions items={lesson('jobs').faq.filter(([q]) => ASKED.includes(q))} />
  </section>
);
