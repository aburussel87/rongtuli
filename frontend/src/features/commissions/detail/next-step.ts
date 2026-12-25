import { date, money } from '@/lib/format';
import type { CommissionDetail } from '@/lib/types';

/** Silence counts as confirmed, so say when. */
const confirmsItself = (c: CommissionDetail) => (c.autoConfirmAt ? ` Without an answer it counts as confirmed on ${date(c.autoConfirmAt)}.` : '');

/** One clear "what happens next" message for the viewer. */
export function nextStepMessage(c: CommissionDetail): string {
  const isBuyer = c.role === 'buyer';
  const next: Record<string, string> = isBuyer
    ? {
        REQUESTED: `${c.artist?.displayName ?? 'The artist'} will reply with a price and date. Nothing is charged yet.`,
        QUOTED: `Accept the quote to pay ${money(c.owedCents + (c.buyerFeeCents ?? 0))}${c.buyerFeeCents ? `, including ${money(c.buyerFeeCents)} in fees` : ''}. The artist starts once it is paid.`,
        ACCEPTED: 'Paid, and held by Tulio. The artist is starting your sketch.',
        IN_PROGRESS: 'Paid, and held by Tulio. The artist is working on your sketch.',
        SKETCH_REVIEW: `Review the sketch: approve it or ask for changes (${c.changeRoundsIncluded - c.changeRoundsUsed} round${c.changeRoundsIncluded - c.changeRoundsUsed === 1 ? '' : 's'} left).`,
        COLOUR_PASS: 'Sketch approved. The artist is painting the final.',
        FINAL_PREVIEW: `Your piece is finished! Check the preview, then confirm it to get the full file.${confirmsItself(c)}`,
        COMPLETED: 'All done. Download your file below.',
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
        COLOUR_PASS: 'Sketch approved. Upload the final when it is done. The buyer sees a watermarked preview until they confirm.',
        FINAL_PREVIEW: `Delivered. Waiting for the buyer to confirm.${confirmsItself(c)}`,
        COMPLETED: 'Completed. Your payout is on its way.',
        DECLINED: 'You declined this request.',
        CANCELLED: c.cancelReason ? `Cancelled: ${c.cancelReason}` : 'This commission was cancelled.',
        DISPUTED: 'A case is open. Add your evidence there; Tulio decides.',
      };
  return next[c.status];
}
