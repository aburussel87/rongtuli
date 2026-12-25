import 'package:material_ui/material_ui.dart';

import 'stars.dart';
import 'tap.dart';

class RatingPicker extends StatelessWidget {
  const RatingPicker({super.key, required this.value, required this.onChanged});
  final int value;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        for (var n = 1; n <= 5; n++)
          Tap(label: '$n star${n > 1 ? 's' : ''}', selected: n == value, onTap: () => onChanged(n), child: Padding(padding: const EdgeInsets.all(5), child: ExcludeSemantics(child: Star(on: n <= value, size: 32)))),
      ]);
}
