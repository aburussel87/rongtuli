import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'checkout_shell.dart';

class CheckoutSuccessPage extends StatelessWidget {
  const CheckoutSuccessPage(this.orders, {super.key});

  /// "id:number,id:number"
  final String orders;

  static final _order = RegExp(r'^([0-9a-f-]{36}):(\d+)$', caseSensitive: false);

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return CheckoutShell(
      child: Padding(
        padding: const EdgeInsets.only(top: 24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 512),
          child: TulioCard(
            padding: const EdgeInsets.all(32),
            child: Column(spacing: 8, children: [
              Container(width: 56, height: 56, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: c.goodSoft), child: Ico(TIcons.check, size: 28, colour: c.goodText)),
              const SizedBox(),
              Text('Thank you!', style: context.title(30)),
              Text("Your order is placed and the artist has been told.", textAlign: TextAlign.center, style: context.text(16, colour: c.ink2)),
              const SizedBox(),
              for (final m in orders.split(',').map(_order.firstMatch).nonNulls) 
                Row(spacing: 8, children: [
                  Expanded(child: Button('View order #${m[2]}', kind: Btn.soft, wide: true, onTap: () => context.open('/orders/${m[1]}'))),
                  Button('Receipt', kind: Btn.soft, icon: const Ico(TIcons.printer, size: 18), onTap: () => context.open('/receipts/order/${m[1]}')),
                ]),
              const SizedBox(),
              Wrap(alignment: WrapAlignment.center, spacing: 8, runSpacing: 8, children: [
                Button('All my orders', onTap: () => context.open('/orders')),
                Button('Keep exploring', kind: Btn.ghost, onTap: () => context.open('/explore')),
              ]),
            ]),
          ),
        ),
      ),
    );
  }
}
