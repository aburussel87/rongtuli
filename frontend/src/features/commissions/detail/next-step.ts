import { date, money } from '@/lib/format';
import type { CommissionDetail } from '@/lib/types';

/** One clear "what happens next" message for the viewer. */
export function nextStepMessage(c: CommissionDetail): string {
  const isBuyer = c.role === 'buyer';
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
  return next[c.status];
}
