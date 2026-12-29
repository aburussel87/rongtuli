import 'package:material_ui/material_ui.dart';

import '../core/theme/theme.dart';
import 'icons.dart';
import 'ui/ui.dart';

typedef PaintStep = (TulioIcon icon, String title, String text);

/// Steps that appear one after another, joined by a line of paint.
class PaintSteps extends StatelessWidget {
  const PaintSteps(this.steps, {super.key});
  final List<PaintStep> steps;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : const Duration(milliseconds: 1300),
        builder: (context, t, _) {
          final paints = context.c.paints;
          return Stack(children: [
            Positioned(
              left: 22,
              top: 16,
              bottom: 32,
              width: 4,
              child: Transform.scale(
                scaleY: Curves.easeInOut.transform(t),
                alignment: Alignment.topCenter,
                child: DecoratedBox(decoration: BoxDecoration(borderRadius: BorderRadius.circular(4), gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [for (final i in const [0, 2, 4]) paints[i].withValues(alpha: 0.35)]))),
              ),
            ),
            Column(spacing: 16, children: [
              for (final (i, (icon, title, text)) in steps.indexed) _step(context, Interval(i * 0.55 / steps.length, i * 0.55 / steps.length + 0.45, curve: Curves.easeOut).transform(t), icon, title, text, [paints[i % paints.length], paints[(i + 1) % paints.length]]),
            ]),
          ]);
        },
      );

  Widget _step(BuildContext context, double t, TulioIcon icon, String title, String text, List<Color> paints) => Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(0, 14 * (1 - t)),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 14, children: [
            Container(
              width: 48,
              height: 48,
              alignment: Alignment.center,
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: paints)),
              child: Ico(icon, size: 22, colour: Colors.white),
            ),
            Expanded(child: Stacked(gap: 2, [Text(title, style: context.text(14, weight: 700)), Text(text, style: context.text(14, colour: context.c.ink2))])),
          ]),
        ),
      );
}
