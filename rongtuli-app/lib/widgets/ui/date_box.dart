import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/theme/theme.dart';
import '../icons.dart';
import 'tap.dart';

/// "2027-01-05", as the API takes a day.
String dayOf(DateTime at) => '${at.year}-${'${at.month}'.padLeft(2, '0')}-${'${at.day}'.padLeft(2, '0')}';

/// Today and `days` later.
DateTime inDays(int days) {
  final now = DateTime.now();
  return DateTime(now.year, now.month, now.day + days);
}

/// Choose a day from a calendar.
class DateBox extends StatelessWidget {
  const DateBox({super.key, required this.value, required this.onChanged, required this.first, required this.label, this.optional = false});
  final DateTime? value;
  final DateTime first;
  final ValueChanged<DateTime?> onChanged;
  final String label;

  /// It can be emptied again.
  final bool optional;

  Future<void> _pick(BuildContext context) async {
    final start = value == null || value!.isBefore(first) ? first : value!;
    final day = await showDatePicker(context: context, initialDate: start, firstDate: first, lastDate: DateTime(first.year + 5, first.month, first.day), helpText: label);
    if (day != null) onChanged(day);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Tap(
      label: '$label: ${value == null ? 'no date yet' : dateText(value)}',
      radius: 16,
      onTap: () => _pick(context),
      child: Container(
        height: 44,
        padding: const EdgeInsets.only(left: 16, right: 12),
        decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.ink.withValues(alpha: 0.07))),
        child: Row(children: [
          Expanded(child: ExcludeSemantics(child: Text(value == null ? 'Choose a day' : dateText(value), maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(15, colour: value == null ? c.muted : c.ink)))),
          if (optional && value != null) Tap(label: 'No date', onTap: () => onChanged(null), child: Ico(TIcons.close, size: 18, colour: c.muted)) else Ico(TIcons.calendar, size: 18, colour: c.muted),
        ]),
      ),
    );
  }
}
