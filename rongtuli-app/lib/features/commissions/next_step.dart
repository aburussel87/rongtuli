import '../../core/format.dart';
import '../../core/money.dart';
import 'data.dart';

/// One clear "what happens next" for whoever looks.
String nextStep(CommissionDetail c) {
  // Silence counts as confirmed, so say when.
  final confirms = c.autoConfirmAt == null ? '' : ' Without an answer it counts as confirmed on ${dateText(c.autoConfirmAt)}.';
  final cancelled = c.cancelReason == null ? 'This commission was cancelled.' : 'Cancelled: ${c.cancelReason}';
  const disputed = 'A case is open. Add your evidence there; Tulio decides.';
  final fees = c.buyerFeeCents > 0 ? ', including ${money(c.buyerFeeCents)} in fees' : '';
  return c.isBuyer
      ? switch (c.status) {
          'REQUESTED' => '${c.artist?.displayName ?? 'The artist'} will reply with a price and date. Nothing is charged yet.',
          'QUOTED' => 'Accept the quote to pay ${money(c.owedCents + c.buyerFeeCents)}$fees. The artist starts once it is paid.',
          'ACCEPTED' => 'Paid, and held by Tulio. The artist is starting your sketch.',
          'IN_PROGRESS' => 'Paid, and held by Tulio. The artist is working on your sketch.',
          'SKETCH_REVIEW' => 'Review the sketch: approve it or ask for changes (${count(c.changeRoundsIncluded - c.changeRoundsUsed, 'round')} left).',
          'COLOUR_PASS' => 'Sketch approved. The artist is painting the final.',
          'FINAL_PREVIEW' => 'Your piece is finished! Check the preview, then confirm it to get the full file.$confirms',
          'COMPLETED' => 'All done. Download your file below.',
          'DECLINED' => c.declineReason == null ? 'The artist declined this request.' : 'Declined: ${c.declineReason}',
          'CANCELLED' => cancelled,
          _ => disputed,
        }
      : switch (c.status) {
          'REQUESTED' => 'Send a quote with your price and delivery date, or decline.',
          'QUOTED' => 'Quote sent. Waiting for the buyer to accept and pay.',
          'ACCEPTED' => 'The buyer paid and Tulio holds the money. Upload your first sketch when ready.',
          'IN_PROGRESS' => 'Upload your first sketch when ready.',
          'SKETCH_REVIEW' => 'Waiting for the buyer to review your sketch.',
          'COLOUR_PASS' => 'Sketch approved. Upload the final when it is done. The buyer sees a watermarked preview until they confirm.',
          'FINAL_PREVIEW' => 'Delivered. Waiting for the buyer to confirm.$confirms',
          'COMPLETED' => 'Completed. Your payout is on its way.',
          'DECLINED' => 'You declined this request.',
          'CANCELLED' => cancelled,
          _ => disputed,
        };
}
