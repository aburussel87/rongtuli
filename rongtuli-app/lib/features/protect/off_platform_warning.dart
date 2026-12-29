import 'package:material_ui/material_ui.dart';

import '../../core/off_platform.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'protect_note.dart';

/// Appears while someone writes contact or payment details. It never stops them from sending.
class OffPlatformWarning extends StatelessWidget {
  const OffPlatformWarning(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    if (!looksOffPlatform(text)) return const SizedBox.shrink();
    final c = context.c;
    return Semantics(
      liveRegion: true,
      child: Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(color: c.warnSoft, borderRadius: BorderRadius.circular(12)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
          Ico(TIcons.alert, size: 16, colour: c.warnText),
          Expanded(
            child: Text.rich(
              TextSpan(children: [
                const TextSpan(text: 'Keep the deal and the payment on Tulio. If you agree or pay elsewhere, Tulio can’t protect or refund you, and repeated attempts can close an account. '),
                WidgetSpan(alignment: PlaceholderAlignment.baseline, baseline: TextBaseline.alphabetic, child: TextLink('Why', size: 12, colour: c.warnText, onTap: () => openProtectPage(context))),
              ]),
              style: context.text(12, colour: c.warnText),
            ),
          ),
        ]),
      ),
    );
  }
}

/// Under a message someone received, when it has contact or payment details in it.
class ReceivedWarning extends StatelessWidget {
  const ReceivedWarning(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    if (!looksOffPlatform(text)) return const SizedBox.shrink();
    final c = context.c;
    return Container(
      margin: const EdgeInsets.only(top: 4),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(color: c.warnSoft, borderRadius: BorderRadius.circular(12)),
      child: Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, spacing: 6, children: [
        Ico(TIcons.alert, size: 14, colour: c.warnText),
        Flexible(
          child: Text.rich(
            TextSpan(children: [
              const TextSpan(text: 'Be careful. If you agree or pay outside Tulio, we can’t protect or refund you. '),
              WidgetSpan(alignment: PlaceholderAlignment.baseline, baseline: TextBaseline.alphabetic, child: TextLink('Why', size: 12, colour: c.warnText, onTap: () => openProtectPage(context))),
            ]),
            style: context.text(12, colour: c.warnText),
          ),
        ),
      ]),
    );
  }
}
