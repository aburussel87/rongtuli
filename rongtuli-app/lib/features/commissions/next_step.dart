import '../../core/format.dart';
import '../../core/money.dart';
import '../posting/words.dart';
import 'data.dart';

/// One clear "what happens next" for whoever looks.
String nextStep(CommissionDetail c) {
  // Silence counts as confirmed, so say when.
  final confirms = c.autoConfirmAt == null ? '' : ' Without an answer it counts as confirmed on ${dateText(c.autoConfirmAt)}.';
  final cancelled = c.cancelReason == null ? 'This commission was cancelled.' : 'Cancelled: ${c.cancelReason}';
  const disputed = 'A case is open. Add your evidence there; Tulio decides.';
  final fees = c.buyerFeeCents > 0 ? ', including ${money(c.buyerFeeCents)} in fees' : '';
  if (c.ranOut) return c.isBuyer ? 'The time is over and the piece isn’t finished. See below what you can do.' : 'The time is over, so you can’t hand anything in now. Write to the buyer: they can give you more time.';
  final hard = c.form == WorkForm.hardCopy;
  if (c.onItsWay) {
    if (hard) {
      return c.isBuyer
          ? 'It’s finished and on its way${c.carrier == null ? '' : ' with ${c.carrier}'}. Confirm it when you have it in your hands.'
          : 'Sent. Mark it as arrived when it is there, so the buyer can’t forget to confirm it.';
    }
    return c.isBuyer ? 'It’s finished! This is the small copy. Next, the original becomes yours.' : 'Handed in. Next, transfer the ownership to the buyer.';
  }
  String per({required String hardCopy, required String digital, required String old}) => switch (c.form) { WorkForm.hardCopy => hardCopy, WorkForm.digital => digital, null => old };
  return c.isBuyer
      ? switch (c.status) {
          'REQUESTED' => '${c.artist?.displayName ?? 'The artist'} will reply with a price and date. Nothing is charged yet.',
          'QUOTED' => 'Accept the quote to pay ${money(c.owedCents + c.buyerFeeCents)}$fees. The artist starts once it is paid.',
          'ACCEPTED' => 'Paid, and held by Tulio. The artist is starting your sketch.',
          'IN_PROGRESS' => 'Paid, and held by Tulio. The artist is working on your sketch.',
          'SKETCH_REVIEW' => 'Review the sketch: approve it or ask for changes (${count(c.changeRoundsIncluded - c.changeRoundsUsed, 'round')} left).',
          'COLOUR_PASS' => 'Sketch approved. The artist is painting the final.',
          'FINAL_PREVIEW' => per(
                hardCopy: 'It arrived. Is it what you agreed? Then confirm it.',
                digital: 'You own the original now. Is it what you agreed? Then confirm it.',
                old: 'Your piece is finished! Check the preview, then confirm it to get the full file.',
              ) +
              confirms,
          'COMPLETED' => per(hardCopy: 'All done. Enjoy your piece!', digital: 'All done. The original is yours, and only your key opens it.', old: 'All done. Download your file below.'),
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
          'COLOUR_PASS' => per(
              hardCopy: 'Sketch approved. Finish it and send it to the address on this page.',
              digital: 'Sketch approved. Hand in the original when it is done: it is locked on your device, and the buyer sees a small copy.',
              old: 'Sketch approved. Upload the final when it is done. The buyer sees a watermarked preview until they confirm.',
            ),
          'FINAL_PREVIEW' => '${per(hardCopy: 'It arrived.', digital: 'The buyer owns the original.', old: 'Delivered.')} Waiting for the buyer to confirm.$confirms',
          'COMPLETED' => 'Completed. Your payout is on its way.',
          'DECLINED' => 'You declined this request.',
          'CANCELLED' => cancelled,
          _ => disputed,
        };
}
