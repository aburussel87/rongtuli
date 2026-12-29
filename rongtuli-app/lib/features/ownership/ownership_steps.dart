import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../learn/learn_link.dart';

const _steps = [
  (TIcons.shield, 'You pay, Tulio holds the money', 'The seller gets nothing yet.'),
  (TIcons.lock, 'The seller hands it over', 'Their device locks the original for you. Nobody in between can open it, not even Tulio.'),
  (TIcons.keyIcon, 'You check it and get your own key', 'The seller’s key stops working.'),
  (TIcons.check, 'You confirm, the seller is paid', 'If something is wrong, open a case instead.'),
];

/// What happens after paying for a digital original.
class OwnershipSteps extends StatelessWidget {
  const OwnershipSteps({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Panel(title: 'How you become the owner', children: [
      Grid(columns: context.isWide ? 2 : 1, children: [
        for (final (icon, title, text) in _steps)
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
            Container(width: 36, height: 36, alignment: Alignment.center, decoration: BoxDecoration(color: c.primarySoft, shape: BoxShape.circle), child: Ico(icon, size: 18, colour: c.primaryText)),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: context.text(14, weight: 700)),
                Text(text, style: context.text(14, colour: c.ink2)),
              ]),
            ),
          ]),
      ]),
      const Align(alignment: Alignment.centerLeft, child: LearnLink('ownership')),
    ]);
  }
}
