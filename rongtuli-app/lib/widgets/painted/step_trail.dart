import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../ui/ui.dart';

/// The paints of the dabs, for as many steps as there are.
const _dabs = {3: [0, 2, 3], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 4]};

/// Three to five steps as dabs of paint on one brushed line. `at`: the open one, from 0. `onGo` lets someone go
/// back to a step they did.
class StepTrail extends StatelessWidget {
  const StepTrail(this.at, {super.key, this.steps = const ['By hand?', 'AI?', 'Details'], this.onGo});
  final int at;
  final List<String> steps;
  final ValueChanged<int>? onGo;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    Widget name(int i) {
      final text = Text(steps[i], textAlign: TextAlign.center, style: context.text(12, weight: 600, colour: i == at ? c.ink : c.muted));
      return onGo != null && i < at ? Tap(label: 'Back to: ${steps[i]}', radius: 8, onTap: () => onGo!(i), child: Padding(padding: const EdgeInsets.symmetric(vertical: 4), child: Center(child: text))) : ExcludeSemantics(child: Padding(padding: const EdgeInsets.symmetric(vertical: 4), child: text));
    }

    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: 'Step ${at + 1} of ${steps.length}: ${steps[at]}',
      child: Center(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: steps.length * 107),
          child: Column(children: [
            TweenAnimationBuilder<double>(
              tween: Tween(end: at.toDouble()),
              duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : const Duration(milliseconds: 800),
              curve: Curves.easeInOutCubic,
              builder: (context, reach, _) => AspectRatio(aspectRatio: steps.length * 100 / 40, child: CustomPaint(painter: _TrailPainter(reach, steps.length, c))),
            ),
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [for (var i = 0; i < steps.length; i++) Expanded(child: name(i))]),
          ]),
        ),
      ),
    );
  }
}

class _TrailPainter extends CustomPainter {
  _TrailPainter(this.reach, this.steps, this.c);

  /// How far the paint has come: 0, 1 and so on are the steps.
  final double reach;
  final int steps;
  final TulioColours c;

  static double _x(int i) => 50 + i * 100;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / (steps * 100));
    final path = Path()..moveTo(50, 20);
    for (var i = 1; i < steps; i++) {
      path.cubicTo(_x(i - 1) + 30, 4, _x(i - 1) + 68, 36, _x(i), 20);
    }
    final line = path.computeMetrics().single;
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    canvas
      ..drawPath(
          path,
          pen
            ..color = c.line
            ..strokeWidth = 4)
      ..drawPath(
          line.extractPath(0, line.length * (reach / (steps - 1)).clamp(0.06, 1)),
          pen
            ..shader = LinearGradient(colors: c.paints).createShader(Rect.fromLTWH(50, 0, (steps - 1) * 100, 40))
            ..strokeWidth = 7);
    for (var i = 0; i < steps; i++) {
      final (at, near) = (Offset(_x(i), 20), (1 - (reach - i).abs()).clamp(0.0, 1.0));
      final radius = 8 + 5 * near;
      if (i <= reach + 0.05) {
        canvas.drawCircle(at, radius, Paint()..color = c.paints[_dabs[steps]![i]]);
      } else {
        canvas
          ..drawCircle(at, radius, Paint()..color = c.surface2)
          ..drawCircle(
              at,
              radius,
              Paint()
                ..style = PaintingStyle.stroke
                ..strokeWidth = 3
                ..color = c.line);
      }
    }
  }

  @override
  bool shouldRepaint(_TrailPainter old) => old.reach != reach || old.steps != steps || old.c != c;
}
