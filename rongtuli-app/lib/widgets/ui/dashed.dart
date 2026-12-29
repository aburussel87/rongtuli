import 'package:material_ui/material_ui.dart';

/// A dashed edge with round corners: a place that is still empty.
class Dashed extends StatelessWidget {
  const Dashed({super.key, required this.colour, this.radius = 16, required this.child});
  final Color colour;
  final double radius;
  final Widget child;

  @override
  Widget build(BuildContext context) => CustomPaint(foregroundPainter: _Dashes(colour, radius), child: child);
}

class _Dashes extends CustomPainter {
  const _Dashes(this.colour, this.radius);
  final Color colour;
  final double radius;

  @override
  void paint(Canvas canvas, Size size) {
    final edge = Path()..addRRect(RRect.fromRectAndRadius((Offset.zero & size).deflate(1), Radius.circular(radius)));
    final paint = Paint()
      ..color = colour
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    for (final line in edge.computeMetrics()) {
      for (var at = 0.0; at < line.length; at += 10) {
        canvas.drawPath(line.extractPath(at, at + 6), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_Dashes old) => old.colour != colour || old.radius != radius;
}
