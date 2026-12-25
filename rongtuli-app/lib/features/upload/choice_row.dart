import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';

/// A few choices side by side, one of them picked. Wraps on a phone.
class ChoiceRow<T> extends StatelessWidget {
  const ChoiceRow(this.label, {super.key, required this.options, required this.value, required this.onChanged, this.hint});
  final String label;
  final String? hint;
  final Map<T, String> options;
  final T value;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Field(
      group: true,
      label: label,
      hint: hint,
      child: Wrap(spacing: 8, runSpacing: 8, children: [
        for (final MapEntry(key: v, value: name) in options.entries)
          Tap(
            label: name,
            selected: v == value,
            radius: 16,
            onTap: () => onChanged(v),
            builder: (context, hover, _) => Container(
              height: 40,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(color: v == value ? c.main : (hover ? c.primarySoft : c.surface2), borderRadius: BorderRadius.circular(16)),
              child: Center(widthFactor: 1, child: ExcludeSemantics(child: Text(name, style: context.text(14, weight: 600, colour: v == value ? Colors.white : c.ink2)))),
            ),
            child: const SizedBox(),
          ),
      ]),
    );
  }
}
