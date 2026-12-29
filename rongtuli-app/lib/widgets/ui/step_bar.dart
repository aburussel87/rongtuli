import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';

/// How far something has come: one bar per step, filled up to `at`.
class StepBar extends StatelessWidget {
  const StepBar(this.steps, {super.key, required this.at});
  final List<String> steps;
  final int at;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
      for (final (i, label) in steps.indexed)
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 6, children: [
            AnimatedContainer(duration: const Duration(milliseconds: 500), height: 6, decoration: BoxDecoration(color: i <= at ? c.main : c.surface2, borderRadius: BorderRadius.circular(3))),
            Text(label, style: context.text(12, weight: i == at ? 700 : 400, colour: i == at ? c.ink : c.muted)),
          ]),
        ),
    ]);
  }
}
