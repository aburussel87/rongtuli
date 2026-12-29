import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../address/place_map.dart';
import 'data.dart';
import '../receipts/receipt_link.dart';

/// The other side, the money, and where it ships to.
class OrderSidebar extends StatelessWidget {
  const OrderSidebar(this.o, {super.key, required this.selling});
  final Order o;
  final bool selling;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final other = selling ? o.buyer : o.seller;
    Widget line(String text) => Text(text, style: context.text(14, colour: c.ink2));
    return Stacked(gap: 24, [
      if (other != null)
        PersonCard(name: other.displayName, username: other.username, avatarUrl: other.avatarUrl, note: selling ? 'Buyer' : 'Artist', action: Button('Profile', small: true, kind: Btn.soft, onTap: () => context.open('/@${other.username}'))),
      Panel(gap: 8, children: [
        Fact('Items', money(o.subtotalCents)),
        if (o.discountCents > 0 && !selling) Fact('Discount', '−${money(o.discountCents)}', colour: c.goodText),
        Fact('Shipping', money(o.shippingCents)),
        if (!selling && o.buyerFeeCents > 0) Fact('Fees', money(o.buyerFeeCents)),
        if (selling && o.platformFeeCents > 0) Fact('Fees', '−${money(o.platformFeeCents)}'),
        Fact(selling ? 'You earn' : 'Total paid', money(selling ? o.payoutCents : o.totalCents), total: true),
        if (o.refundCents > 0) Fact('Refunded', money(o.refundCents), colour: c.badText),
        ReceiptLink('order', o.id),
      ]),
      if (o.shipName != null)
        Panel(title: 'Shipping to', small: true, gap: 4, children: [
          Text(o.shipName!, style: context.text(14)),
          for (final l in o.shipLines) line(l),
          if (o.shipPin case final pin?) MapLink(pin),
          if (o.trackingNumber != null)
            Container(
              margin: const EdgeInsets.only(top: 8),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(12)),
              child: Stacked(gap: 0, [
                SelectableText('${o.carrier} · ${o.trackingNumber}', style: context.text(14)),
                if (o.shippedAt != null) Text('Shipped ${dateText(o.shippedAt)}', style: context.text(12, colour: c.muted)),
              ]),
            ),
        ]),
      if (selling) SelectableText('Contact email: ${o.contactEmail}. Use it only for this order.', style: context.text(12, colour: c.muted)),
    ]);
  }
}
