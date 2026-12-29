'use client';
import { Box, Check, Download, KeyIcon } from '@/components/icons';
import { date, money } from '@/lib/format';
import type { CommissionDetail } from '@/lib/types';
import { ProtectNote } from '@/features/protect/protect-note';
import { FilePicker } from './file-picker';
import { nextStepMessage } from './next-step';
import type { CommissionState } from './use-commission';
import { Busy } from '@/components/ui';

const HELD_UNTIL = { HARD_COPY: 'the piece has arrived', DIGITAL: 'the original belongs to its new owner', OLD: 'the piece is finished' };

/** What happens next, the latest sketch or final, and the buttons for this step. */
export function CommissionWorkCard({ c, commission }: { c: CommissionDetail; commission: CommissionState }) {
  const { act, setModal } = commission;
  const A = c.actions;
  const isBuyer = c.role === 'buyer';
  const sketch = c.assets.filter((a) => a.kind === 'SKETCH').at(-1);
  const preview = c.assets.filter((a) => a.kind === 'PREVIEW').at(-1);
  const final = c.assets.find((a) => a.kind === 'FINAL');
  const showcase = final ?? preview ?? sketch;
  const busy = act.isPending;
  /** The buttons share one action: only the pressed one shows it is working. */
  const doing = (path: string) => busy && act.variables?.path === path;

  return (
    <section className="card p-4 sm:p-5">
      <p className="rounded-2xl bg-primary-soft/70 px-4 py-3 text-sm font-medium text-ink">{nextStepMessage(c)}</p>

      {(A.accept || c.status === 'FINAL_PREVIEW') && (
        <ProtectNote className="mt-3">
          {isBuyer
            ? `We hold your payment and only release it to the artist when ${HELD_UNTIL[c.form ?? 'OLD']} and you confirm it.`
            : `We hold the buyer’s payment for you and release it when ${HELD_UNTIL[c.form ?? 'OLD']} and they confirm it.`}
        </ProtectNote>
      )}

      {showcase && (
        <figure className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={showcase.url} alt={`${showcase.kind.toLowerCase()} for ${c.title}`} className="mx-auto max-h-[520px] w-auto rounded-2xl bg-surface-2 object-contain" />
          <figcaption className="mt-2 text-center text-xs text-muted">
            {showcase.kind === 'SKETCH' ? 'Latest sketch' : showcase.kind === 'PREVIEW' ? (c.form === 'HARD_COPY' ? 'The finished piece' : 'Watermarked small copy') : 'Final file'} · {date(showcase.createdAt)}
          </figcaption>
        </figure>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {A.accept && (
          <button className="btn btn-primary" disabled={busy} onClick={() => (c.form === 'HARD_COPY' ? setModal('pay') : act.mutate({ path: 'accept' }))}>
            <Busy on={doing('accept')}>
              Accept and pay {money(c.owedCents + (c.buyerFeeCents ?? 0))}
            </Busy>
          </button>
        )}
        {A.quote && (
          <button className="btn btn-primary" onClick={() => setModal('quote')}>
            {c.status === 'QUOTED' ? 'Change quote' : 'Send quote'}
          </button>
        )}
        {A.uploadSketch && <FilePicker label={sketch ? 'Upload a new sketch' : 'Upload sketch'} busy={doing('sketch')} disabled={busy} onPick={(file) => act.mutate({ path: 'sketch', file })} />}
        {A.reviewSketch && (
          <button className="btn btn-good" disabled={busy} onClick={() => act.mutate({ path: 'approve-sketch' })}>
            <Busy on={doing('approve-sketch')}>
              <Check size={16} /> Approve sketch
            </Busy>
          </button>
        )}
        {A.requestChanges && (
          <button className="btn btn-soft" onClick={() => setModal('changes')}>
            Ask for changes
          </button>
        )}
        {A.uploadPreview && c.form && (
          <button className="btn btn-primary" onClick={() => setModal(c.form === 'HARD_COPY' ? 'send' : 'hand-in')}>
            {c.form === 'HARD_COPY' ? <Box size={16} /> : <KeyIcon size={16} />} {c.form === 'HARD_COPY' ? 'I finished and sent it' : preview ? 'Replace the file' : 'Hand in the original'}
          </button>
        )}
        {A.markArrived && (
          <button className="btn btn-primary" disabled={busy} onClick={() => act.mutate({ path: 'arrived' })}>
            <Busy on={doing('arrived')}>
              <Check size={16} /> It arrived
            </Busy>
          </button>
        )}
        {A.uploadPreview && !c.form && <FilePicker label="Upload final" busy={doing('preview')} disabled={busy} onPick={(file) => act.mutate({ path: 'preview', file })} />}
        {A.confirm && (
          <button className="btn btn-good" onClick={() => setModal('confirm')}>
            <Check size={16} /> {c.owedCents > 0 ? `Confirm and pay ${money(c.owedCents)}` : c.form === 'HARD_COPY' ? 'I have it, confirm' : c.form ? 'Confirm' : 'Confirm and get the file'}
          </button>
        )}
        {final && (isBuyer || c.role === 'artist') && c.status === 'COMPLETED' && (
          <a className="btn btn-primary" href={`${final.url}?download=1`} download>
            <Download size={16} /> Download final file
          </a>
        )}
        {A.review && (
          <button className="btn btn-soft" onClick={() => setModal('review')}>
            Leave a review
          </button>
        )}
        {A.decline && (
          <button className="btn btn-ghost" onClick={() => setModal('decline')}>
            Decline
          </button>
        )}
      </div>
    </section>
  );
}
