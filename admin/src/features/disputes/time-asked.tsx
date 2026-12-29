import { date } from '@/lib/format';
import type { StaffCase } from './case-types';

const ANSWER = { ASKED: 'no answer yet', GRANTED: 'given', REFUSED: 'refused' };

/** Each time the artist asked for more days, with the buyer's answer. */
export const TimeAsked = ({ list }: { list: NonNullable<StaffCase['commission']>['extensions'] }) => (
  <div className="border-t border-line pt-3">
    <h3 className="mb-1 font-bold">More time</h3>
    <ul className="space-y-1.5 text-ink-2">
      {list.map((x) => (
        <li key={x.id} className="break-words">
          {date(x.createdAt)}: {x.days} {x.days === 1 ? 'day' : 'days'}, <b>{ANSWER[x.status]}</b>
          {x.reason && <span className="block text-muted">“{x.reason}”</span>}
        </li>
      ))}
    </ul>
  </div>
);
