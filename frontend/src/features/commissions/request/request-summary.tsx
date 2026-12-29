import Link from 'next/link';
import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui';
import { formLabel, type Form } from '@/features/posting/words';
import { date, money } from '@/lib/format';
import type { CommissionPackage } from '@/lib/types';
import type { CommissionInfo } from './types';

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between gap-3 py-1.5">
    <dt className="text-muted">{label}</dt>
    <dd className="min-w-0 truncate font-semibold">{children}</dd>
  </div>
);

/** Everything the artist gets, before it is sent. */
export function RequestSummary({ a, pkg, form, subject, brief, files, neededBy, budget }: { a: CommissionInfo; pkg: CommissionPackage | null; form: Form; subject: string; brief: string; files: File[]; neededBy: string; budget: string }) {
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <Avatar name={a.displayName} username={a.username} url={a.avatarUrl} size={44} />
        <div className="min-w-0">
          <p className="truncate font-bold">{a.displayName}</p>
          <p className="truncate text-sm text-muted">@{a.username}</p>
        </div>
      </div>
      <dl className="mt-4 divide-y divide-line text-sm">
        <Row label="Package">{subject.trim() ? `${pkg?.name}: ${subject.trim()}` : pkg?.name}</Row>
        <Row label="You get">{formLabel(form)}</Row>
        <Row label="Starting price">{money(pkg?.priceCents)}</Row>
        {budget.trim() && <Row label="Your budget">৳{budget.trim()}</Row>}
        {neededBy && <Row label="Needed by">{date(neededBy)}</Row>}
        <Row label="Change rounds">{a.changeRoundsIncluded} included</Row>
      </dl>
      <p className="mt-3 whitespace-pre-wrap break-words border-t border-line pt-4 text-sm text-ink-2">{brief}</p>
      {files.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          With {files.length} reference {files.length === 1 ? 'picture' : 'pictures'}. Only you and the artist see them.
        </p>
      )}
      <ol className="mt-5 list-inside list-decimal space-y-1.5 rounded-2xl bg-surface-2 p-4 text-[13px] text-ink-2">
        <li>The artist replies with a price and a date.</li>
        <li>You accept and pay. Tulio holds the money.</li>
        <li>You approve the sketch, and the artist finishes the piece.</li>
        <li>{form === 'DIGITAL' ? 'The ownership goes to you.' : 'It is sent to you.'} You confirm, and the artist is paid.</li>
      </ol>
      <p className="mt-3 text-center text-xs text-muted">
        See the{' '}
        <Link href="/legal/commissions" className="link" target="_blank">
          commission rules
        </Link>{' '}
        for cancellations and refunds.
      </p>
    </div>
  );
}
