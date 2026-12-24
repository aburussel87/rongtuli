'use client';
import Link from 'next/link';
import { Avatar, Busy, ErrorBox } from '@/components/ui';
import { date, money } from '@/lib/format';
import type { CommissionPackage } from '@/lib/types';
import type { CommissionInfo } from './types';

/** Terms at a glance, how it works, and the Send button. */
export function RequestSummary({ a, pkg, neededBy, error, sending }: { a: CommissionInfo; pkg: CommissionPackage | null; neededBy: string; error: unknown; sending: boolean }) {
  const deposit = pkg ? Math.round((pkg.priceCents * a.depositPercent) / 100) : 0;
  return (
    <aside className="min-w-0">
      <div className="card sticky top-24 p-5">
        <div className="flex items-center gap-3">
          <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={44} />
          <div className="min-w-0">
            <p className="truncate font-bold">{a.displayName}</p>
            <p className="truncate text-sm text-muted">@{a.username}</p>
          </div>
        </div>
        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Package</dt>
            <dd className="truncate font-semibold">{pkg?.name ?? '—'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Starting price</dt>
            <dd className="font-semibold">{money(pkg?.priceCents)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Deposit when you accept</dt>
            <dd className="font-semibold">~{money(deposit)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Change rounds</dt>
            <dd className="font-semibold">{a.changeRoundsIncluded} included</dd>
          </div>
          {neededBy && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Needed by</dt>
              <dd className="font-semibold">{date(neededBy)}</dd>
            </div>
          )}
        </dl>
        <ol className="mt-5 space-y-1.5 rounded-2xl bg-surface-2 p-4 text-[13px] text-ink-2">
          <li>1. You send a request. Nothing is charged.</li>
          <li>2. The artist replies with a quote and date.</li>
          <li>3. Accept to pay a {a.depositPercent}% deposit.</li>
          <li>4. Approve the sketch, then pay the rest for the final file.</li>
        </ol>
        <ErrorBox error={error} />
        <button className="btn btn-primary mt-4 h-12 w-full text-base" disabled={!pkg || sending}>
          <Busy on={sending} label="Sending…">
            Send request
          </Busy>
        </button>
        <p className="mt-3 text-center text-xs text-muted">
          See the{' '}
          <Link href="/legal/commissions" className="link" target="_blank">
            commission rules
          </Link>{' '}
          for cancellations and refunds.
        </p>
      </div>
    </aside>
  );
}
