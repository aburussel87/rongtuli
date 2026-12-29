import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';

class ReceiptLink extends StatelessWidget {
  const ReceiptLink(this.kind, this.id, {super.key, this.text = 'Receipt'});
  final String kind, id, text;

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerLeft,
        child: Button(text, small: true, kind: Btn.soft, icon: const Ico(TIcons.receipt, size: 16), onTap: () => context.open('/receipts/$kind/$id')),
      );
}
