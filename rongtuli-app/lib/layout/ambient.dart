import 'package:material_ui/material_ui.dart';

import '../core/theme/theme.dart';

/// The washes of paint behind every page.
class Ambient extends StatelessWidget {
  const Ambient({super.key});

  @override
  Widget build(BuildContext context) => RepaintBoundary(child: CustomPaint(size: Size.infinite, painter: _AmbientPainter(context.c)));
}

class _AmbientPainter extends CustomPainter {
  _AmbientPainter(this.c);
  final TulioColours c;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawColor(c.page, BlendMode.src);
    final strength = c.dark ? 2 : 1;
    void glow(Color paint, double share, Offset centre) {
      final circle = Rect.fromCircle(center: centre, radius: 480);
      canvas.drawRect(circle, Paint()..shader = RadialGradient(colors: [paint.withValues(alpha: share * strength), paint.withValues(alpha: 0)]).createShader(circle));
    }

    glow(c.paints[0], 0.15, const Offset(128, 64));
    glow(c.paints[3], 0.11, Offset(size.width - 64, size.height * 0.1 + 480));
    glow(c.paints[2], 0.10, Offset(size.width * 0.24 + 480, size.height + 128));
  }

  @override
  bool shouldRepaint(_AmbientPainter old) => old.c != c;
}
