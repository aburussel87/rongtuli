import 'package:material_ui/material_ui.dart';

import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/theme/theme.dart';
import '../../widgets/picture/small_picture.dart';
import '../../widgets/ui/ui.dart';
import '../protect/protect_note.dart';
import 'data.dart';

/// What is bought, the discount code, the totals and the Pay button.
class CheckoutSummary extends StatelessWidget {
  const CheckoutSummary(this.q, {super.key, required this.code, required this.codeProblem, required this.onCode, required this.onApply, required this.paying, required this.onPay});
  final Quote q;
  final TextEditingController code;
  final String? codeProblem;
  final VoidCallback onCode, onApply, onPay;
  final bool paying;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    Widget small(String text, Color colour) => Text(text, style: context.text(12, colour: colour));
    Widget fee(String label, Cost cost) => Fact(label, null, child: PriceTag(cost, show: money));
    return Panel(title: 'Order summary', children: [
      for (final i in q.items)
        Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
          SmallPicture(i.imageUrl, radius: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(i.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 700)),
              Text('${i.name}${i.quantity > 1 ? ' × ${i.quantity}' : ''}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.muted)),
              Text('by ${i.artist}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
              if (i.ownership) Text('You become its only owner', style: context.text(12, weight: 600, colour: c.primaryText)),
            ]),
          ),
          Text(money(i.priceCents * i.quantity), style: context.text(14, weight: 700)),
        ]),
      Stacked(gap: 4, [
        Row(spacing: 8, children: [
          Expanded(child: TextBox(controller: code, hint: 'Discount code', label: 'Discount code', capitals: TextCapitalization.characters, onChanged: (_) => onCode())),
          ListenableBuilder(listenable: code, builder: (_, _) => Button('Apply', kind: Btn.soft, onTap: code.text.trim().isEmpty ? null : onApply)),
        ]),
        if (codeProblem != null) small(codeProblem!, c.badText),
        if (q.discount case final d?) small('${d.code}: ${d.percentOff}% off items', c.goodText),
      ]),
      Container(height: 1, color: c.line),
      Stacked(gap: 8, [
        Fact('Subtotal', money(q.subtotalCents)),
        if (q.discountCents > 0) Fact('Discount', '−${money(q.discountCents)}', colour: c.goodText),
        Fact('Shipping', q.shippingCents > 0 ? money(q.shippingCents) : (q.needsShipping ? 'Free' : 'None (digital)')),
        for (final (label, cost) in [('Tulio Protect fee', q.protectFee), ('Payment fee', q.paymentFee)])
          if (cost.now > 0 || cost.was > 0) fee(label, cost),
        Fact('Total', money(q.totalCents), total: true),
        if (q.sellers > 1) small("You'll get ${q.sellers} orders: one for each artist, and one for each digital original.", c.muted),
      ]),
      ProtectNote(q.items.every((i) => i.ownership) ? 'We hold your payment until the ownership is yours and you confirm it.' : 'We hold your payment until you confirm that everything arrived as agreed.'),
      Button(paying ? 'Placing order…' : 'Pay ${money(q.totalCents)}', wide: true, height: 48, busy: paying, onTap: onPay),
      Prose('By paying you agree to the [Terms](/legal/terms) and [refund rules](/legal/refunds).', size: 12, align: TextAlign.center, colour: c.muted),
    ]);
  }
}
