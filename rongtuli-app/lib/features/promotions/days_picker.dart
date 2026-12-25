import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';

/// How long to run, and what that costs. `day`: the price of one day.
class DaysPicker extends StatelessWidget {
  const DaysPicker({super.key, required this.days, required this.day, required this.onChanged});
  final int days;
  final Cost day;
  final ValueChanged<int> onChanged;

  static const _most = 30;

  @override
  Widget build(BuildContext context) => Field(
        label: 'For ${count(days, 'day')}',
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Slider(label: 'Days', value: days.toDouble(), min: 1, max: _most.toDouble(), divisions: _most - 1, semanticFormatterCallback: (v) => count(v.round(), 'day'), onChanged: (v) => onChanged(v.round())),
          if (day.now == 0 && day.was == 0)
            Text('Free right now', style: context.text(14, weight: 700, colour: context.c.goodText))
          else
            Wrap(spacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
              PriceTag(Cost(day.now * days, day.was * days), show: money, size: 18, weight: 700),
              if (day.now > 0) Text('at ${money(day.now)} a day', style: context.text(14, colour: context.c.muted)),
            ]),
        ]),
      );
}
