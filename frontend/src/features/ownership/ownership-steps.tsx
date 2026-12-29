import { Check, KeyIcon, Lock, Shield } from '@/components/icons';
import { LearnLink } from '@/features/learn/learn-link';

const STEPS = [
  { icon: Shield, title: 'You pay, Tulio holds the money', text: 'The seller gets nothing yet.' },
  { icon: Lock, title: 'The seller hands it over', text: 'Their device locks the original for you. Nobody in between can open it, not even Tulio.' },
  { icon: KeyIcon, title: 'You check it and get your own key', text: 'The seller’s key stops working.' },
  { icon: Check, title: 'You confirm, the seller is paid', text: 'If something is wrong, open a case instead.' },
];

/** What happens after paying for a digital original. */
export function OwnershipSteps() {
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="h2">How you become the owner</h2>
        <LearnLink about="ownership" className="text-sm" />
      </div>
      <ol className="mt-4 grid gap-4 sm:grid-cols-2">
        {STEPS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
              <Icon size={18} />
            </span>
            <span className="min-w-0 text-sm">
              <b className="block">{title}</b>
              <span className="text-ink-2">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
