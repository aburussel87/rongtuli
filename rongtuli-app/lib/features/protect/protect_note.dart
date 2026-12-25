import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';

/// A line about where the money is, with a link to how Tulio Protect works.
class ProtectNote extends StatelessWidget {
  const ProtectNote(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(color: context.c.goodSoft, borderRadius: BorderRadius.circular(16)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
          Ico(TIcons.shield, colour: context.c.goodText),
          Expanded(child: Prose('**Tulio Protect.** $text [How it works](/legal/protect)')),
        ]),
      );
}

/// Tulio's reminder about paying elsewhere leads here.
void openProtectPage(BuildContext context) => context.open('/legal/protect#off-platform');

/// Confirming releases the held money for good, so it is asked once more.
Future<bool> askConfirm(BuildContext context, {String extra = '', required Future<void> Function() run}) => ask(
      context,
      title: 'Is everything as agreed?',
      body: 'Confirming releases your payment to the artist. After that you can’t open a case or get a refund through Tulio. $extra',
      no: 'Not yet',
      yes: 'Confirm and release payment',
      kind: Btn.good,
      run: (_) => run(),
    );
