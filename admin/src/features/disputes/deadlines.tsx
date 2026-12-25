import { Clock } from '@/components/icons';
import { dateTime } from '@/lib/format';

/** Which of the two periods a case is in: collecting evidence, or waiting for a decision. */
export function Deadlines({ evidenceDueAt, decisionDueAt }: { evidenceDueAt: string | null; decisionDueAt: string | null }) {
  if (!decisionDueAt) return null;
  const now = new Date();
  const collecting = !!evidenceDueAt && new Date(evidenceDueAt) > now;
  const late = new Date(decisionDueAt) < now;
  return (
    <p className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ${late ? 'bg-bad-soft text-bad' : collecting ? 'bg-primary-soft/60' : 'bg-warn-soft text-warn'}`}>
      <Clock className="shrink-0" />
      <span>
        {collecting && `Both sides can add evidence until ${dateTime(evidenceDueAt)}. `}
        {late ? `A decision was due ${dateTime(decisionDueAt)}.` : `Decide by ${dateTime(decisionDueAt)}.`}
      </span>
    </p>
  );
}
