import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'layout.dart';
import 'prose.dart';

/// Short points under each other. **Bold** works.
class Bullets extends StatelessWidget {
  const Bullets(this.points, {super.key});
  final List<String> points;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Stacked(gap: 6, [
      for (final point in points)
        Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 10, children: [
          Container(margin: const EdgeInsets.only(left: 6, top: 8), width: 5, height: 5, decoration: BoxDecoration(color: c.muted, shape: BoxShape.circle)),
          Expanded(child: Prose(point, colour: c.ink2)),
        ]),
    ]);
  }
}
