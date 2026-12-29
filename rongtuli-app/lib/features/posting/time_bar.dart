import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'days.dart';

/// `paint`: which of the theme's five, from 1.
typedef Stretch = ({String label, int days, int paint});

/// Stretches of time as strokes of paint, as long as their share of it.
class TimeBar extends StatelessWidget {
  const TimeBar(this.stretches, {super.key, required this.end});
  final List<Stretch> stretches;
  final String end;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    BoxDecoration paint(Stretch s) => BoxDecoration(color: c.paints[s.paint - 1], borderRadius: BorderRadius.circular(6));
    return Stacked(gap: 10, [
      if (stretches.isNotEmpty) Row(spacing: 6, children: [for (final s in stretches) Expanded(flex: s.days.clamp(1, 9999), child: Container(height: 12, decoration: paint(s)))]),
      Wrap(spacing: 20, runSpacing: 4, children: [
        for (final s in stretches)
          Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
            Container(width: 10, height: 10, decoration: paint(s)),
            Flexible(child: Prose('${s.label}: **${count(s.days, 'day')}**', size: 12, colour: c.ink2)),
          ]),
        Text(end, style: context.text(12, colour: c.ink2)),
      ]),
    ]);
  }
}

/// What a date leaves for the work: the delivery days come off.
class WorkTime extends StatelessWidget {
  const WorkTime(this.due, {super.key, required this.deliveryDays});
  final DateTime due;
  final int deliveryDays;

  @override
  Widget build(BuildContext context) {
    final work = daysTo(due) - deliveryDays;
    if (work < 1) {
      return Semantics(
        liveRegion: true,
        child: Note(deliveryDays > 0 ? 'Delivery takes ${count(deliveryDays, 'day')} of it, so there is no time left to work. Choose a later day.' : 'Choose a later day, so there is time to work.', tone: Tone.warn),
      );
    }
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(16)),
      child: TimeBar(
        [(label: 'Work', days: work, paint: 1), if (deliveryDays > 0) (label: 'Delivery', days: deliveryDays, paint: 3)],
        end: deliveryDays > 0 ? 'Sent by ${dateText(daysAfter(due, -deliveryDays))}, there by ${dateText(due)}' : 'Finished by ${dateText(due)}',
      ),
    );
  }
}
