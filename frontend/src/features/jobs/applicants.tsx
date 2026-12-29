'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Avatar, Busy, ErrorBox, Modal, Stars } from '@/components/ui';
import { post } from '@/lib/api';
import { ExperienceBadge } from '@/features/artists/experience-badge';
import { date, money } from '@/lib/format';
import { count } from '@/lib/pricing';
import type { JobDetail } from './types';

/** The offers on my job. Choosing one turns the job into a commission, which is then paid. */
export function Applicants({ job }: { job: JobDetail }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [picked, setPicked] = useState<JobDetail['applications'][number] | null>(null);
  const choose = useMutation({
    mutationFn: (applicationId: string) => post<{ commissionId: string }>(`/jobs/${job.id}/applications/${applicationId}/choose`),
    onSuccess: ({ commissionId }) => {
      for (const key of ['job', 'jobs', 'commissions']) void qc.invalidateQueries({ queryKey: [key] });
      router.push(`/commissions/${commissionId}`);
    },
  });
  return (
    <section>
      <h2 className="h2 mb-3">Offers ({job.applications.length})</h2>
      {!job.applications.length && <p className="card p-5 text-sm text-muted">No offers yet. You get a notification for each one.</p>}
      <ul className="space-y-3">
        {job.applications.map((a) => (
          <li key={a.id} className={`card p-4 sm:p-5 ${a.status === 'CHOSEN' ? 'ring-2 ring-good' : ''}`}>
            <div className="flex flex-wrap items-center gap-3">
              <Link href={`/@${a.artist.username}`} className="flex min-w-0 flex-1 basis-44 items-center gap-3">
                <Avatar name={a.artist.displayName} username={a.artist.username} url={a.artist.avatarUrl} size={40} />
                <span className="min-w-0">
                  <span className="block truncate font-bold">{a.artist.displayName}</span>
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    {a.rating === null ? 'No reviews yet' : <><Stars rating={a.rating} /> {a.rating} ({a.reviewCount})</>}
                  </span>
                  <ExperienceBadge of={a.experience} />
                </span>
              </Link>
              <div className="text-right">
                <p className="text-lg font-extrabold">{money(a.priceCents)}</p>
                <p className="text-xs text-muted">by {date(a.dueDate)}{a.deliveryDays > 0 && `, ${count(a.deliveryDays, 'day')} of it delivery`}</p>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-ink-2">{a.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {a.status === 'CHOSEN' && a.commissionId ? (
                <Link href={`/commissions/${a.commissionId}`} className="btn btn-primary btn-sm">
                  Open the commission
                </Link>
              ) : (
                job.status === 'OPEN' && (
                  <button className="btn btn-primary btn-sm" onClick={() => setPicked(a)}>
                    Choose
                  </button>
                )
              )}
              <Link href={`/@${a.artist.username}`} className="btn btn-soft btn-sm">
                See their work
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <Modal open={!!picked} onClose={() => setPicked(null)} title={`Choose ${picked?.artist.displayName}?`}>
        <p className="text-sm text-ink-2">
          The job closes and becomes a commission for {money(picked?.priceCents)}, {job.form === 'HARD_COPY' ? 'with you' : 'finished'} by {date(picked?.dueDate)}. You pay on the next page, and Tulio holds the payment until you confirm the finished piece.
        </p>
        <div className="mt-4 empty:hidden">
          <ErrorBox error={choose.error} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setPicked(null)}>
            Back
          </button>
          <button className="btn btn-primary" disabled={choose.isPending} onClick={() => picked && choose.mutate(picked.id)}>
            <Busy on={choose.isPending}>Choose this artist</Busy>
          </button>
        </div>
      </Modal>
    </section>
  );
}
