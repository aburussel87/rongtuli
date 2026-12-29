import { Prose, plain } from './prose';

export type Question = [question: string, answer: string];

/** Questions that open to show their answer. */
export const Questions = ({ items }: { items: Question[] }) => (
  <div className="space-y-3">
    {items.map(([q, a]) => (
      <details key={q} className="card group p-5">
        <summary className="cursor-pointer list-none font-bold marker:hidden">
          <span className="flex items-center justify-between gap-3">
            {q}
            <span className="text-muted transition group-open:rotate-45">+</span>
          </span>
        </summary>
        <p className="mt-3 text-ink-2">
          <Prose text={a} />
        </p>
      </details>
    ))}
  </div>
);

/** What search engines read about them. */
export const questionData = (items: Question[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })),
});
