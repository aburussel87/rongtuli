'use client';
import Link from 'next/link';
import { BackLink, ErrorBox, PageLoader } from '@/components/ui';
import { ThreadView } from '@/features/messages/thread-view';
import { COMMISSION_STATUS } from '@/lib/format';
import { CommissionDialogs } from './commission-dialogs';
import { CommissionSidebar } from './commission-sidebar';
import { CommissionWorkCard } from './commission-work-card';
import { StagesBar } from './stages-bar';
import { useCommission } from './use-commission';

export function CommissionView({ id }: { id: string }) {
  const commission = useCommission(id);
  const { query: q, setModal } = commission;

  if (q.isLoading) return <PageLoader />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const c = q.data;
  const isBuyer = c.role === 'buyer';
  const other = isBuyer ? c.artist : c.buyer;
  const status = COMMISSION_STATUS[c.status];

  return (
    <div>
      <BackLink href={isBuyer ? '/commissions' : '/studio/commissions'}>Commissions</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="h1 break-words">{c.title}</h1>
          <p className="mt-1 text-sm text-muted">
            Commission #{c.number} · {isBuyer ? 'by' : 'for'}{' '}
            {other ? (
              <Link href={`/@${other.username}`} className="link">
                {other.displayName}
              </Link>
            ) : (
              'a deleted account'
            )}
          </p>
        </div>
        <span className={`pill ${status.tone}`}>{isBuyer ? status.buyer : status.artist}</span>
      </div>

      <div className="mt-5">
        <StagesBar stages={c.stages} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <CommissionWorkCard c={c} commission={commission} />

          {c.conversationId && (
            <section>
              <h2 className="h2 mb-3">Messages</h2>
              <div className="flex h-[min(38rem,80dvh)] flex-col overflow-hidden rounded-2xl border border-line">
                <ThreadView key={c.conversationId} id={c.conversationId} />
              </div>
            </section>
          )}
        </div>

        <CommissionSidebar c={c} setModal={setModal} />
      </div>

      <CommissionDialogs c={c} commission={commission} />
    </div>
  );
}
