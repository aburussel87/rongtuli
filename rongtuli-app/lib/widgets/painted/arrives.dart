import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';

/// A new question comes in from the side, one part after another.
class Arrives extends StatelessWidget {
  const Arrives({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    return Column(children: [
      for (final (i, child) in children.indexed)
        TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: still ? Duration.zero : Duration(milliseconds: 600 + i * 60),
          curve: Interval(i * 0.06, 1, curve: Curves.easeOutCubic),
          builder: (context, t, child) => Opacity(opacity: t, child: Transform.translate(offset: Offset(40 * (1 - t), 0), child: child)),
          child: child,
        ),
    ]);
  }
}

/// One stroke of paint under the question.
class Underline extends StatelessWidget {
  const Underline({super.key, required this.width});
  final double width;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : const Duration(milliseconds: 1000),
        curve: const Interval(0.25, 1, curve: Curves.easeInOutCubic),
        builder: (context, t, _) => CustomPaint(size: Size(width, width * 16 / 220), painter: _UnderlinePainter(t, context.c.paints)),
      );
}

class _UnderlinePainter extends CustomPainter {
  _UnderlinePainter(this.drawn, this.paints);
  final double drawn;
  final List<Color> paints;

  static final _line = (Path()
        ..moveTo(6, 10)
        ..cubicTo(60, 1, 140, 14, 214, 5))
      .computeMetrics()
      .single;

  @override
  void paint(Canvas canvas, Size size) {
    if (drawn == 0) return;
    canvas
      ..scale(size.width / 220)
      ..drawPath(
        _line.extractPath(0, _line.length * drawn),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = 7
          ..shader = LinearGradient(colors: [paints[0], paints[2], paints[4]]).createShader(const Rect.fromLTWH(0, 0, 220, 16)),
      );
  }

  @override
  bool shouldRepaint(_UnderlinePainter old) => old.drawn != drawn || old.paints != paints;
}
