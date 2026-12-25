import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../icons.dart';
import 'prose.dart';
import 'tap.dart';

/// A box to tick, or with `round` one of several to choose from.
class CheckRow extends StatelessWidget {
  const CheckRow(this.label, {super.key, required this.on, required this.onTap, this.hint, this.round = false, this.bold = false});
  final String label;
  final String? hint;
  final bool on, round, bold;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Semantics(
      checked: on,
      inMutuallyExclusiveGroup: round,
      child: Tap(
        label: hint == null ? label : '$label. $hint',
        onTap: onTap,
        child: ExcludeSemantics(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
              AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                width: 20,
                height: 20,
                margin: const EdgeInsets.only(top: 1),
                decoration: BoxDecoration(
                  color: on && !round ? c.main : c.surface,
                  borderRadius: BorderRadius.circular(round ? 10 : 6),
                  border: Border.all(color: on ? c.main : c.muted.withValues(alpha: 0.6), width: round && on ? 6 : 1.5),
                ),
                child: on && !round ? const Ico(TIcons.check, size: 14, stroke: 3, colour: Colors.white) : null,
              ),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(label, style: context.text(14, weight: bold || hint != null ? 600 : 400)),
                  if (hint != null) Prose(hint!, size: 12, colour: c.muted),
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}
