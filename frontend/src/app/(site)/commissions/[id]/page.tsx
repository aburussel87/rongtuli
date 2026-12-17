'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { Check, Download, Upload } from '@/components/icons';
import { ThreadView } from '@/components/thread';
import { Avatar, BackLink, ErrorBox, Field, Modal, PageLoader, RatingPicker, Stars } from '@/components/ui';
import { api, get, post } from '@/lib/api';
import { COMMISSION_STATUS, date, dollarsToCents, money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { CommissionDetail } from '@/lib/types';

function StagesBar({ stages }: { stages: CommissionDetail['stages'] }) {
  const currentIndex = stages.findIndex((s) => s.state === 'current');
  const current = stages[currentIndex];
  return (
    <div>
      <ol className="flex min-w-0 gap-1.5 sm:gap-2" aria-label="Progress">
        {stages.map((s) => (
          <li key={s.label} className="min-w-0 flex-1" aria-current={s.state === 'current' ? 'step' : undefined}>
            <div
              className={`h-1.5 rounded-full ${
                s.state === 'done' ? 'bg-primary' : s.state === 'current' ? 'bg-primary/55' : s.state === 'stopped' ? 'bg-line' : 'bg-surface-2'
              }`}
            />
            <p className={`mt-1.5 hidden truncate text-xs sm:block ${s.state === 'current' ? 'font-bold text-ink' : 'text-muted'}`}>{s.label}</p>
          </li>
        ))}
      </ol>
      {/* Phones: one readable line instead of seven squeezed labels. */}
      {current && (
        <p className="mt-2 text-xs text-muted sm:hidden">
          Step {currentIndex + 1} of {stages.length}: <span className="font-bold text-ink">{current.label}</span>
        </p>
      )}
    </div>
  );
}

function FilePicker({ label, onPick, busy }: { label: string; onPick: (f: File) => void; busy: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => ref.current?.click()}>
        <Upload size={16} /> {busy ? 'Uploading…' : label}
      </button>
      <input
        ref={ref}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-semibold">{children}</dd>
    </div>
  );
}

export default function CommissionPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const toast = useToast();
  const [modal, setModal] = useState<null | 'quote' | 'decline' | 'changes' | 'cancel' | 'review' | 'dispute'>(null);
  const [text, setText] = useState('');
  const [quote, setQuote] = useState({ price: '', due: '', note: '' });
  const [rating, setRating] = useState(5);

  const q = useQuery({ queryKey: ['commission', id], queryFn: () => get<CommissionDetail>(`/commissions/${id}`) });
  const act = useMutation({
    mutationFn: async ({ path, body, file }: { path: string; body?: unknown; file?: File }) => {
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        return api(`/commissions/${id}/${path}`, { method: 'POST', body: fd });
      }
      return path === 'dispute' ? post('/disputes', body) : post(`/commissions/${id}/${path}`, body);
    },
    onSuccess: (_d, v) => {
      const msgs: Record<string, string> = {
        quote: 'Quote sent',
        decline: 'Request declined',
        accept: 'Deposit paid. The artist can start!',
        sketch: 'Sketch sent for review',
        'approve-sketch': 'Sketch approved',
        'request-changes': 'Changes requested',
        preview: 'Final preview sent',
        'pay-balance': 'Paid. Your final file is ready to download.',
        cancel: 'Commission cancelled',
        review: 'Thanks for your review!',
        dispute: 'Case opened. Support will be in touch.',
      };
      toast(msgs[v.path] ?? 'Done', { tone: 'good' });
      setModal(null);
      setText('');
      void qc.invalidateQueries({ queryKey: ['commission', id] });
      void qc.invalidateQueries({ queryKey: ['commissions'] });
      if (q.data?.conversationId) void qc.invalidateQueries({ queryKey: ['thread', q.data.conversationId] });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  if (q.isLoading) return <PageLoader />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const c = q.data;
  const A = c.actions;
  const isBuyer = c.role === 'buyer';
  const other = isBuyer ? c.artist : c.buyer;
  const status = COMMISSION_STATUS[c.status];
  const sketch = c.assets.filter((a) => a.kind === 'SKETCH').at(-1);
  const preview = c.assets.filter((a) => a.kind === 'PREVIEW').at(-1);
  const final = c.assets.find((a) => a.kind === 'FINAL');
  const references = c.assets.filter((a) => a.kind === 'REFERENCE');
  const showcase = final ?? preview ?? sketch;
  const busy = act.isPending;

  // One clear "what happens next" message for the viewer.
  const next: Record<string, string> = isBuyer
    ? {
        REQUESTED: `${c.artist?.displayName ?? 'The artist'} will reply with a price and date. Nothing is charged yet.`,
        QUOTED: `Accept the quote to pay a ${money(c.depositCents)} deposit (50%). The rest is due when the final is ready.`,
        ACCEPTED: 'The artist is starting your sketch.',
        IN_PROGRESS: 'The artist is working on your sketch.',
        SKETCH_REVIEW: `Review the sketch: approve it or ask for changes (${c.changeRoundsIncluded - c.changeRoundsUsed} round${c.changeRoundsIncluded - c.changeRoundsUsed === 1 ? '' : 's'} left).`,
        COLOUR_PASS: 'Sketch approved. The artist is painting the final.',
        FINAL_PREVIEW: `Your final is ready! Pay the remaining ${money(c.balanceCents)} to download the full file${c.balanceDueAt ? ` (by ${date(c.balanceDueAt)})` : ''}.`,
        COMPLETED: 'All done. Download your file below.',
        DECLINED: c.declineReason ? `Declined: ${c.declineReason}` : 'The artist declined this request.',
        CANCELLED: c.cancelReason ? `Cancelled: ${c.cancelReason}` : 'This commission was cancelled.',
        DISPUTED: 'A case is open. Support will review it and contact you both.',
      }
    : {
        REQUESTED: 'Send a quote with your price and delivery date, or decline.',
        QUOTED: 'Quote sent. Waiting for the buyer to accept and pay the deposit.',
        ACCEPTED: 'Deposit paid. Upload your first sketch when ready.',
        IN_PROGRESS: 'Upload your first sketch when ready.',
        SKETCH_REVIEW: 'Waiting for the buyer to review your sketch.',
        COLOUR_PASS: 'Sketch approved. Upload the final when it is done. Buyers see a watermarked preview until they pay.',
        FINAL_PREVIEW: 'Final delivered. Waiting for the buyer to pay the balance.',
        COMPLETED: 'Completed. Your payout is on its way.',
        DECLINED: 'You declined this request.',
        CANCELLED: c.cancelReason ? `Cancelled: ${c.cancelReason}` : 'This commission was cancelled.',
        DISPUTED: 'A case is open. Support will review it and contact you both.',
      };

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
          <section className="card p-4 sm:p-5">
            <p className="rounded-2xl bg-primary-soft/70 px-4 py-3 text-sm font-medium text-ink">{next[c.status]}</p>

            {showcase && (
              <figure className="mt-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={showcase.url} alt={`${showcase.kind.toLowerCase()} for ${c.title}`} className="mx-auto max-h-[520px] w-auto rounded-2xl bg-surface-2 object-contain" />
                <figcaption className="mt-2 text-center text-xs text-muted">
                  {showcase.kind === 'SKETCH' ? 'Latest sketch' : showcase.kind === 'PREVIEW' ? 'Watermarked preview' : 'Final file'} · {date(showcase.createdAt)}
                </figcaption>
              </figure>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {A.accept && (
                <button className="btn btn-primary" disabled={busy} onClick={() => act.mutate({ path: 'accept' })}>
                  Accept and pay {money(c.depositCents)} deposit
                </button>
              )}
              {A.quote && (
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setQuote({
                      price: String((c.quoteCents ?? c.startingPriceCents) / 100),
                      due: c.dueDate?.slice(0, 10) ?? '',
                      note: c.quoteNote ?? '',
                    });
                    setModal('quote');
                  }}
                >
                  {c.status === 'QUOTED' ? 'Change quote' : 'Send quote'}
                </button>
              )}
              {A.uploadSketch && <FilePicker label={sketch ? 'Upload a new sketch' : 'Upload sketch'} busy={busy} onPick={(file) => act.mutate({ path: 'sketch', file })} />}
              {A.reviewSketch && (
                <button className="btn btn-good" disabled={busy} onClick={() => act.mutate({ path: 'approve-sketch' })}>
                  <Check size={16} /> Approve sketch
                </button>
              )}
              {A.requestChanges && (
                <button className="btn btn-soft" onClick={() => setModal('changes')}>
                  Ask for changes
                </button>
              )}
              {A.uploadPreview && <FilePicker label="Upload final" busy={busy} onPick={(file) => act.mutate({ path: 'preview', file })} />}
              {A.payBalance && (
                <button className="btn btn-primary" disabled={busy} onClick={() => act.mutate({ path: 'pay-balance' })}>
                  Pay {money(c.balanceCents)} and download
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

          {c.conversationId && (
            <section className="card p-4 sm:p-5">
              <h2 className="h2 mb-3">Messages</h2>
              <ThreadView id={c.conversationId} />
            </section>
          )}
        </div>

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
              <Row label="Package">{c.packageName}</Row>
              <Row label={c.quoteCents ? 'Agreed price' : 'Starting price'}>{money(c.quoteCents ?? c.startingPriceCents)}</Row>
              {c.depositCents !== null && <Row label="Deposit (50%)">{money(c.depositCents)}{c.timestamps.depositPaidAt ? ' · paid' : ''}</Row>}
              {c.balanceCents !== null && <Row label="Balance">{money(c.balanceCents)}{c.timestamps.balancePaidAt ? ' · paid' : ''}</Row>}
              {c.refundCents ? <Row label="Refunded">{money(c.refundCents)}</Row> : null}
              {c.budgetCents && <Row label="Buyer's budget">{money(c.budgetCents)}</Row>}
              <Row label="Use">{c.intendedUse === 'COMMERCIAL' ? 'Commercial' : 'Personal'}</Row>
              {c.neededBy && <Row label="Needed by">{date(c.neededBy)}</Row>}
              {c.dueDate && <Row label="Delivery date">{date(c.dueDate)}</Row>}
              <Row label="Change rounds">
                {c.changeRoundsUsed} of {c.changeRoundsIncluded} used
              </Row>
            </dl>
            {c.quoteNote && <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-sm">“{c.quoteNote}”</p>}
          </section>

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

          {c.disputes.length > 0 && (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-bold">Support case</h2>
              {c.disputes.map((d) => (
                <Link key={d.id} href={`/disputes/${d.id}`} className="link block">
                  Case opened {date(d.createdAt)} · {d.status.toLowerCase().replace('_', ' ')}
                </Link>
              ))}
            </section>
          )}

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
      </div>

      <Modal open={modal === 'quote'} onClose={() => setModal(null)} title="Send a quote">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ path: 'quote', body: { quoteCents: dollarsToCents(quote.price), dueDate: quote.due, note: quote.note || undefined } });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price (USD)">
              <input className="field" inputMode="decimal" required value={quote.price} onChange={(e) => setQuote({ ...quote, price: e.target.value })} />
            </Field>
            <Field label="Delivery date">
              <input className="field" type="date" required min={new Date().toISOString().slice(0, 10)} value={quote.due} onChange={(e) => setQuote({ ...quote, due: e.target.value })} />
            </Field>
          </div>
          <Field label="Note to the buyer (optional)">
            <textarea className="field" rows={3} maxLength={1000} value={quote.note} onChange={(e) => setQuote({ ...quote, note: e.target.value })} placeholder="What's included, sizes, file formats…" />
          </Field>
          <p className="hint">The buyer pays 50% to start and 50% when the final is ready. Rongtuli's commission fee is taken from your payout.</p>
          <button className="btn btn-primary w-full" disabled={busy}>
            Send quote
          </button>
        </form>
      </Modal>

      <Modal open={modal === 'decline' || modal === 'changes' || modal === 'cancel' || modal === 'dispute'} onClose={() => setModal(null)} title={
        modal === 'decline' ? 'Decline this request?' : modal === 'changes' ? 'What should change?' : modal === 'cancel' ? 'Cancel this commission?' : 'Open a case with support'
      }>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (modal === 'changes') act.mutate({ path: 'request-changes', body: { note: text } });
            else if (modal === 'dispute') act.mutate({ path: 'dispute', body: { commissionId: c.id, reason: text } });
            else act.mutate({ path: modal!, body: { reason: text || undefined } });
          }}
        >
          {modal === 'cancel' && c.cancelOutcome && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{c.cancelOutcome}</p>}
          {modal === 'dispute' && (
            <p className="text-sm text-ink-2">
              Try sorting it out in messages first. If you can't agree, support reviews both sides. Payouts are paused while the case is open.
            </p>
          )}
          <textarea
            className="field"
            rows={4}
            required={modal === 'changes' || modal === 'dispute'}
            minLength={modal === 'dispute' ? 10 : modal === 'changes' ? 3 : undefined}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={modal === 'changes' ? 'e.g. Make the background warmer and the ears a bit bigger' : modal === 'dispute' ? 'What went wrong?' : 'Reason (optional)'}
          />
          <ErrorBox error={act.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
              Back
            </button>
            <button className={`btn ${modal === 'cancel' || modal === 'decline' ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>
              {modal === 'decline' ? 'Decline' : modal === 'changes' ? 'Send' : modal === 'cancel' ? 'Cancel commission' : 'Open case'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={modal === 'review'} onClose={() => setModal(null)} title="How did it go?">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ path: 'review', body: { rating, body: text } });
          }}
        >
          <RatingPicker value={rating} onChange={setRating} />
          <textarea className="field" rows={4} required minLength={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="What was it like working with this artist?" />
          <button className="btn btn-primary w-full" disabled={busy}>
            Post review
          </button>
        </form>
      </Modal>
    </div>
  );
}
