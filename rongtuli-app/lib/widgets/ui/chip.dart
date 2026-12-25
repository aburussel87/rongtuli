import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'pill.dart';
import 'tap.dart';

/// One of several filters.
class FilterChoice extends StatelessWidget {
  const FilterChoice(this.label, {super.key, required this.on, required this.onTap, this.tone, this.lead, this.family});
  final String label;
  final bool on;
  final VoidCallback onTap;
  final Tone? tone;

  /// Before the words.
  final Widget? lead;

  /// A font to show itself in.
  final String? family;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final (fill, text) = on ? (c.inkFill, Colors.white) : tone?.of(c) ?? (c.surface, c.ink);
    return Tap(
      onTap: onTap,
      selected: on,
      shrink: 0.95,
      radius: 99,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        height: 36,
        padding: EdgeInsets.only(left: lead == null ? 16 : 8, right: 16),
        decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(99), border: Border.all(color: on ? Colors.transparent : c.line)),
        child: Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [?lead, Text(label, style: context.text(13, weight: 600, colour: text, height: 1.2).copyWith(fontFamily: family))]),
      ),
    );
  }
}
