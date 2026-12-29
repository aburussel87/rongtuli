'use client';
import { Clock } from '@/components/icons';
import { Busy } from '@/components/ui';
import { LearnLink } from '@/features/learn/learn-link';
import { daysTo } from '@/features/posting/days';
import { TimeBar, type Stretch } from '@/features/posting/time-bar';
import { date } from '@/lib/format';
import { count } from '@/lib/pricing';
import type { CommissionDetail } from '@/lib/types';
import type { CommissionState } from './use-commission';

const TIMED = ['ACCEPTED', 'IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS'];

function leftText(left: number) {
  if (left < 0) return 'The last day was ' + (left === -1 ? 'yesterday' : `${-left} days ago`);
  return left === 0 ? 'Today is the last day' : `${count(left, 'day')} left`;
}

/** How much time is left for the work, and asking for or giving more of it. */
export function TimeCard({ c, commission: { act, setModal } }: { c: CommissionDetail; commission: CommissionState }) {
  if (!c.workDueDate || !TIMED.includes(c.status)) return null;
  const A = c.actions;
  const artist = c.role === 'artist';
  const hard = c.form === 'HARD_COPY';
  const left = daysTo(c.workDueDate);
  const asked = c.extensions.find((e) => e.status === 'ASKED');
  const start = c.timestamps.paidAt ?? c.timestamps.acceptedAt;
  const used = start ? Math.max(0, -daysTo(start)) : 0;
  const stretches: Stretch[] = [
    ...(used ? [{ label: 'So far', days: used, paint: 2 } as const] : []),
    ...(left > 0 ? [{ label: 'Left', days: left, paint: 1 } as const] : []),
    ...(c.deliveryDays ? [{ label: 'Delivery', days: c.deliveryDays, paint: 3 } as const] : []),
  ];
  const answering = (grant: boolean) => act.isPending && act.variables?.path === 'more-time/answer' && (act.variables.body as { grant: boolean }).grant === grant;
  const answer = (grant: boolean) => act.mutate({ path: 'more-time/answer', body: { grant }, done: grant ? 'The artist has more time now.' : 'The artist knows the date stays.' });
  const over = !!c.incompleteAt;
  return (
    <section className={`card p-5 ${over ? 'ring-2 ring-bad/40' : ''}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 font-bold">
          <Clock size={20} className={over || left < 2 ? 'text-bad' : 'text-primary'} /> {over ? 'Not finished in time' : 'Time for the work'}
        </h2>
        {!over && <p className={`font-display text-lg font-bold ${left < 2 ? 'text-bad' : ''}`}>{leftText(left)}</p>}
      </div>
      {over ? (
        <p className="mt-3 text-sm text-ink-2" aria-live="polite">
          {artist
            ? `The buyer gets their money back on ${date(c.caseUntil!)}, and you lose 50 points. Until then they can give you more time. If you think this is unfair, open a case and show what you have.`
            : `You get your money back on ${date(c.caseUntil!)}. You don’t have to do anything. Until then you can give the artist more time, or open a case.`}{' '}
          <LearnLink about="jobs" />
        </p>
      ) : (
        <>
          {stretches.length > 0 && (
            <div className="mt-4">
              <TimeBar stretches={stretches} end={hard ? `Sent by ${date(c.workDueDate)}, there by ${date(c.dueDate!)}` : `Finished by ${date(c.workDueDate)}`} />
            </div>
          )}
          {c.status === 'SKETCH_REVIEW' && <p className="mt-3 text-sm text-muted">The time stands still while {artist ? 'the buyer looks' : 'you look'} at the sketch.</p>}
        </>
      )}
      {asked && (
        <div className="mt-4 rounded-2xl bg-warn-soft p-4 text-sm" aria-live="polite">
          <p>
            <b className="text-warn">{artist ? `You asked for ${count(asked.days, 'more day')}.` : `${c.artist?.displayName ?? 'The artist'} asks for ${count(asked.days, 'more day')}.`}</b> {asked.reason && <q>{asked.reason}</q>}
          </p>
          <p className="mt-1 text-ink-2">{artist ? 'Without an answer the date stays as it is, so keep going.' : 'If you say no, the date stays. If it isn’t finished by then, you can get your money back.'}</p>
          {A.answerTime && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-good btn-sm" disabled={act.isPending} onClick={() => answer(true)}>
                <Busy on={answering(true)}>Agree</Busy>
              </button>
              <button className="btn btn-ghost btn-sm" disabled={act.isPending} onClick={() => answer(false)}>
                <Busy on={answering(false)}>Keep the date</Busy>
              </button>
            </div>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
        {(A.askForTime || A.giveTime) && (
          <button className={`btn btn-sm ${over ? 'btn-primary' : 'btn-soft'}`} onClick={() => setModal('more-time')}>
            {A.askForTime ? 'Ask for more time' : 'Give more time'}
          </button>
        )}
        {over && A.dispute && (
          <button className="btn btn-ghost btn-sm" onClick={() => setModal('dispute')}>
            Open a case
          </button>
        )}
      </div>
    </section>
  );
}
