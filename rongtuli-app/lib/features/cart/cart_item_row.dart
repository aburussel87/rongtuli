import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/small_picture.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

class CartItemRow extends StatelessWidget {
  const CartItemRow(this.i, {super.key, required this.busy, required this.onQuantity, required this.onRemove});
  final CartItem i;
  final bool busy;
  final ValueChanged<int> onQuantity;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    void open() => context.open('/art/${i.slug}');
    return Opacity(
      opacity: i.available ? 1 : 0.7,
      child: TulioCard(
        padding: EdgeInsets.all(context.isWide ? 16 : 12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
          Tap(label: 'See ${i.title}', radius: 16, onTap: open, child: SmallPicture(i.imageUrl, size: context.isWide ? 96 : 80)),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              TextLink(i.title, weight: 700, colour: c.ink, size: 16, onTap: open),
              Text('${i.name} · by ${i.artist}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.muted)),
              const SizedBox(height: 4),
              if (i.problem != null)
                Text(i.problem!, style: context.text(14, weight: 500, colour: c.badText))
              else
                Text.rich(TextSpan(children: [
                  TextSpan(text: money(i.priceCents), style: context.text(14, weight: 700)),
                  if (i.shippingCents > 0) TextSpan(text: ' + ${money(i.shippingCents)} shipping', style: context.text(14, colour: c.muted)),
                ])),
              const SizedBox(height: 8),
              Wrap(spacing: 12, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
                if (i.type == 'PRINT' && i.available)
                  Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [
                    Text('Qty', style: context.text(14, colour: c.muted)),
                    SizedBox(
                      width: 80,
                      child: Select<int>(
                        label: 'Quantity',
                        height: 36,
                        value: i.quantity,
                        options: {for (var n = 1; n <= math.max(i.quantity, math.min(10, i.remaining ?? 10)); n++) n: '$n'},
                        onChanged: onQuantity,
                      ),
                    ),
                  ]),
                Button('Remove', small: true, kind: Btn.ghost, colour: c.badText, busy: busy, icon: const Ico(TIcons.trash, size: 15), onTap: onRemove),
              ]),
            ]),
          ),
        ]),
      ),
    );
  }
}
