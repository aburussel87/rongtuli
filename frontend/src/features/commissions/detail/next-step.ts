import { date, money } from '@/lib/format';
import type { CommissionDetail } from '@/lib/types';

/** Silence counts as confirmed, so say when. */
const confirmsItself = (c: CommissionDetail) => (c.autoConfirmAt ? ` Without an answer it counts as confirmed on ${date(c.autoConfirmAt)}.` : '');

/** One clear "what happens next" message for the viewer. */
export function nextStepMessage(c: CommissionDetail): string {
  const isBuyer = c.role === 'buyer';
  if (c.incompleteAt && ['IN_PROGRESS', 'COLOUR_PASS'].includes(c.status)) return isBuyer ? 'The time is over and the piece isn’t finished. See below what you can do.' : 'The time is over, so you can’t hand anything in now. Write to the buyer: they can give you more time.';
  const waiting = c.status === 'FINAL_PREVIEW' && !c.arrivedAt;
  if (waiting && c.form === 'HARD_COPY')
    return isBuyer
      ? `It’s finished and on its way${c.carrier ? ` with ${c.carrier}` : ''}. Confirm it when you have it in your hands.`
      : 'Sent. Mark it as arrived when it is there, so the buyer can’t forget to confirm it.';
  if (waiting && c.form === 'DIGITAL') return isBuyer ? 'It’s finished! This is the small copy. Next, the original becomes yours.' : 'Handed in. Next, transfer the ownership to the buyer.';
  const next: Record<string, string> = isBuyer
    ? {
        REQUESTED: `${c.artist?.displayName ?? 'The artist'} will reply with a price and date. Nothing is charged yet.`,
        QUOTED: `Accept the quote to pay ${money(c.owedCents + (c.buyerFeeCents ?? 0))}${c.buyerFeeCents ? `, including ${money(c.buyerFeeCents)} in fees` : ''}. The artist starts once it is paid.`,
        ACCEPTED: 'Paid, and held by Tulio. The artist is starting your sketch.',
        IN_PROGRESS: 'Paid, and held by Tulio. The artist is working on your sketch.',
        SKETCH_REVIEW: `Review the sketch: approve it or ask for changes (${c.changeRoundsIncluded - c.changeRoundsUsed} round${c.changeRoundsIncluded - c.changeRoundsUsed === 1 ? '' : 's'} left).`,
        COLOUR_PASS: 'Sketch approved. The artist is painting the final.',
        FINAL_PREVIEW: `${c.form === 'HARD_COPY' ? 'It arrived. Is it what you agreed? Then confirm it.' : c.form === 'DIGITAL' ? 'You own the original now. Is it what you agreed? Then confirm it.' : 'Your piece is finished! Check the preview, then confirm it to get the full file.'}${confirmsItself(c)}`,
        COMPLETED: c.form === 'HARD_COPY' ? 'All done. Enjoy your piece!' : c.form === 'DIGITAL' ? 'All done. The original is yours, and only your key opens it.' : 'All done. Download your file below.',
        DECLINED: c.declineReason ? `Declined: ${c.declineReason}` : 'The artist declined this request.',
        CANCELLED: c.cancelReason ? `Cancelled: ${c.cancelReason}` : 'This commission was cancelled.',
        DISPUTED: 'A case is open. Add your evidence there; Tulio decides.',
      }
    : {
        REQUESTED: 'Send a quote with your price and delivery date, or decline.',
        QUOTED: 'Quote sent. Waiting for the buyer to accept and pay.',
        ACCEPTED: 'The buyer paid and Tulio holds the money. Upload your first sketch when ready.',
        IN_PROGRESS: 'Upload your first sketch when ready.',
        SKETCH_REVIEW: 'Waiting for the buyer to review your sketch.',
        COLOUR_PASS:
          c.form === 'HARD_COPY'
            ? 'Sketch approved. Finish it and send it to the address on this page.'
            : c.form === 'DIGITAL'
              ? 'Sketch approved. Hand in the original when it is done: it is locked on your device, and the buyer sees a small copy.'
              : 'Sketch approved. Upload the final when it is done. The buyer sees a watermarked preview until they confirm.',
        FINAL_PREVIEW: `${c.form === 'DIGITAL' ? 'The buyer owns the original.' : c.form === 'HARD_COPY' ? 'It arrived.' : 'Delivered.'} Waiting for the buyer to confirm.${confirmsItself(c)}`,
        COMPLETED: 'Completed. Your payout is on its way.',
        DECLINED: 'You declined this request.',
        CANCELLED: c.cancelReason ? `Cancelled: ${c.cancelReason}` : 'This commission was cancelled.',
        DISPUTED: 'A case is open. Add your evidence there; Tulio decides.',
      };
  return next[c.status];
}
