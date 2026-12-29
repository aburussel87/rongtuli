'use client';
import type { ReactNode } from 'react';
import { Avatar, Stars } from '@/components/ui';
import { SupportCases } from '@/features/disputes/support-cases';
import { ReceiptLink } from '@/features/receipts/receipt-link';
import { date, money } from '@/lib/format';
import type { CommissionDetail } from '@/lib/types';
import { formLabel } from '@/features/posting/words';
import { Address } from './address';
import type { CommissionState } from './use-commission';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-semibold">{children}</dd>
    </div>
  );
}

/** The other party, the terms, the brief and its references. */
export function CommissionSidebar({ c, setModal }: { c: CommissionDetail; setModal: CommissionState['setModal'] }) {
  const A = c.actions;
  const isBuyer = c.role === 'buyer';
  const other = isBuyer ? c.artist : c.buyer;
  const references = c.assets.filter((a) => a.kind === 'REFERENCE');

  return (
    <aside className="min-w-0 space-y-6">
      <section className="card p-5">
        {other && (
          <div className="mb-4 flex items-center gap-3">
            <Avatar name={other.displayName} username={other.username} url={other.avatarUrl} size={44} />
            <div className="min-w-0">
              <p className="truncate font-bold">{other.displayName}</p>
              <p className="truncate text-sm text-muted">{isBuyer ? 'Artist' : 'Buyer'}</p>
            </div>
          </div>
        )}
        <dl className="divide-y divide-line">
          {c.form && <Row label="Kind">{formLabel(c.form)}</Row>}
          <Row label="Package">{c.packageName}</Row>
          <Row label={c.quoteCents ? 'Agreed price' : 'Starting price'}>{money(c.quoteCents ?? c.startingPriceCents)}</Row>
          {!!c.buyerFeeCents && <Row label="Fees">{money(c.buyerFeeCents)}</Row>}
          {!!c.artistFeeCents && <Row label="Fees">−{money(c.artistFeeCents)}</Row>}
          {c.paidCents > 0 && <Row label={c.timestamps.confirmedAt ? 'Paid and released' : 'Paid, held by Tulio'}>{money(c.paidCents + (c.buyerFeeCents ?? 0))}</Row>}
          {c.refundCents ? <Row label="Refunded">{money(c.refundCents)}</Row> : null}
          {c.budgetCents && <Row label="Buyer's budget">{money(c.budgetCents)}</Row>}
          <Row label="Use">{c.intendedUse === 'COMMERCIAL' ? 'Commercial' : 'Personal'}</Row>
          {c.neededBy && <Row label="Needed by">{date(c.neededBy)}</Row>}
          {c.deliveryDays > 0 && c.workDueDate && <Row label="Sent by">{date(c.workDueDate)}</Row>}
          {c.dueDate && <Row label={c.form === 'HARD_COPY' ? 'With the buyer by' : c.form ? 'Finished by' : 'Delivery date'}>{date(c.dueDate)}</Row>}
          {c.carrier && <Row label="Sent with">{c.carrier}</Row>}
          {c.trackingNumber && <Row label="Tracking number">{c.trackingNumber}</Row>}
          <Row label="Change rounds">
            {c.changeRoundsUsed} of {c.changeRoundsIncluded} used
          </Row>
        </dl>
        {c.paidCents > 0 && <ReceiptLink kind="commission" id={c.id} />}
        {c.quoteNote && <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-sm">“{c.quoteNote}”</p>}
      </section>

      {c.shipTo && (
        <section className="card p-5 text-sm">
          <h2 className="font-bold">{isBuyer ? 'It goes to' : 'Send it to'}</h2>
          <Address to={c.shipTo} />
        </section>
      )}

      <section className="card p-5">
        <h2 className="mb-2 text-sm font-bold">Brief</h2>
        <p className="whitespace-pre-wrap break-words text-sm text-ink-2">{c.brief}</p>
        {references.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {references.map((r) => (
              <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="h-16 w-16 overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.url} alt="Reference" className="h-full w-full object-cover" />
              </a>
            ))}
          </div>
        )}
      </section>

      {c.review && (
        <section className="card p-5">
          <h2 className="mb-2 text-sm font-bold">Review</h2>
          <Stars rating={c.review.rating} />
          <p className="mt-1 text-sm text-ink-2">{c.review.body}</p>
        </section>
      )}

      <SupportCases disputes={c.disputes} />

      {(A.cancel || A.dispute) && (
        <div className="flex flex-wrap gap-x-5 gap-y-2 px-1 text-sm">
          {A.cancel && (
            <button className="link text-bad" onClick={() => setModal('cancel')}>
              Cancel commission
            </button>
          )}
          {A.dispute && (
            <button className="link" onClick={() => setModal('dispute')}>
              Problem? Open a case
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
