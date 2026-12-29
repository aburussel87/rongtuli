'use client';
import { Calendar, Clock, User, Wallet } from '@/components/icons';
import { FormIcon } from '@/features/posting/form-bar';
import { formLabel } from '@/features/posting/words';
import { date, money } from '@/lib/format';
import { count } from '@/lib/pricing';
import { daysLeft } from './job-status';
import type { Job } from './types';

/** What an artist wants to know before applying: budget, time left and competition. */
export function JobFacts({ job }: { job: Job }) {
  const left = daysLeft(job.deadline);
  const budget = job.budgetMinCents === job.budgetMaxCents ? money(job.budgetMinCents) : `${money(job.budgetMinCents)} to ${money(job.budgetMaxCents)}`;
  return (
    <ul className="paint flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink-2">
      <li className="flex items-center gap-1.5">
        <Wallet size={16} className="text-(--tint)" /> <b>{budget}</b>
      </li>
      {job.form && (
        <li className="flex items-center gap-1.5">
          <span className="text-(--tint)">
            <FormIcon form={job.form} size={16} />
          </span>
          {formLabel(job.form)}
        </li>
      )}
      <li className="flex items-center gap-1.5" title={`Apply by ${date(job.deadline)}`}>
        <Calendar size={16} className="text-(--tint)" />
        {!job.acceptsApplications ? `Until ${date(job.deadline)}` : left === 0 ? 'Last day to apply' : `${count(left, 'day')} left`}
      </li>
      {job.neededBy && (
        <li className="flex items-center gap-1.5">
          <Clock size={16} className="text-(--tint)" /> Needed by {date(job.neededBy)}
        </li>
      )}
      <li className="flex items-center gap-1.5">
        <User size={16} className="text-(--tint)" /> {count(job.applicationCount, 'artist')} applied
        {job.acceptsApplications && ` · ${count(job.openSpots, 'spot')} left`}
      </li>
    </ul>
  );
}
