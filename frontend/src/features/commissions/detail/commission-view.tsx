'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import Link from 'next/link';
import { BackLink, ErrorBox } from '@/components/ui';
import { OriginalTools } from '@/features/ownership/original-tools';
import { TransferPanel } from '@/features/ownership/transfer-panel';
import { ThreadView } from '@/features/messages/thread-view';
import { commissionStatus } from '@/lib/format';
import { CommissionDialogs } from './commission-dialogs';
import { CommissionSidebar } from './commission-sidebar';
import { CommissionWorkCard } from './commission-work-card';
import { TimeCard } from './time-card';
import { StagesBar } from './stages-bar';
import { useCommission } from './use-commission';

export function CommissionView({ id }: { id: string }) {
  const commission = useCommission(id);
  const { query: q, setModal } = commission;

  if (q.isLoading) return <PageSkeleton />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const c = q.data;
  const isBuyer = c.role === 'buyer';
  const other = isBuyer ? c.artist : c.buyer;
  const status = commissionStatus(c, isBuyer ? 'buyer' : 'artist');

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
        <span className={`pill ${status.tone}`}>{status.label}</span>
      </div>

      <div className="mt-5">
        <StagesBar stages={c.stages} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <CommissionWorkCard c={c} commission={commission} />
          <TimeCard c={c} commission={commission} />
          {c.transfer && c.role !== 'staff' && (
            <TransferPanel
              transfer={c.transfer}
              as={isBuyer ? 'buyer' : 'seller'}
              sale={{ title: c.title, username: c.buyer?.username, picture: c.assets.filter((a) => a.kind === 'PREVIEW').at(-1)?.url ?? null, confirmed: c.status === 'COMPLETED', blocked: c.status === 'DISPUTED' }}
              onProblem={() => setModal('dispute')}
            />
          )}
          {c.transfer && c.role !== 'staff' && isBuyer === (c.transfer.status === 'ACCEPTED') && <OriginalTools id={c.id} title={c.title} />}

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
