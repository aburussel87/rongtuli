import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';

typedef Experience = ({int points, int finished});
Experience experienceOf(Json j) => (points: j['points'] as int, finished: j['finished'] as int);

/// Experience from finished jobs and commissions. Nothing yet: nothing to show. `detailed`: among the numbers of
/// a profile.
class ExperienceBadge extends StatelessWidget {
  const ExperienceBadge(this.e, {super.key, this.detailed = false});
  final Experience? e;
  final bool detailed;

  @override
  Widget build(BuildContext context) {
    final (c, e) = (context.c, this.e);
    if (e == null || (e.points == 0 && e.finished == 0)) return const SizedBox.shrink();
    final star = Ico(TIcons.star, size: detailed ? 16 : 13, colour: c.primaryText);
    if (!detailed) return Row(mainAxisSize: MainAxisSize.min, spacing: 4, children: [star, Flexible(child: Text('${compact(e.points)} experience · ${e.finished} finished', style: context.text(12, colour: c.muted)))]);
    return Tap(
      radius: 8,
      onTap: () => context.open('/learn/jobs'),
      child: Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
        star,
        Text.rich(TextSpan(children: [TextSpan(text: compact(e.points), style: context.text(16, weight: 700)), TextSpan(text: ' experience', style: context.text(14, colour: c.muted))])),
      ]),
    );
  }
}
