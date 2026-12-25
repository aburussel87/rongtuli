import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/theme/colour.dart';
import '../../core/theme/theme.dart';

/// The loader's silk ribbon, closed into the letter o. Each hair is an oval, tilted a little more than
/// the last: together they weave over each other like a twisted ribbon, and stay centred while it turns.
class LivingO extends StatefulWidget {
  const LivingO({super.key, required this.size});
  final double size;

  @override
  State<LivingO> createState() => _LivingOState();
}

class _LivingOState extends State<LivingO> with SingleTickerProviderStateMixin {
  late final _turn = AnimationController(vsync: this, duration: const Duration(seconds: 5));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _turn.stop() : _turn.repeat();
  }

  @override
  void dispose() {
    _turn.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RotationTransition(
        turns: _turn,
        child: RepaintBoundary(child: CustomPaint(size: Size.square(widget.size), painter: _HairsPainter(context.c.paints))),
      );
}

class _HairsPainter extends CustomPainter {
  _HairsPainter(this.paints);
  final List<Color> paints;

  static const _hairs = 17;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..translate(size.width / 2, size.height / 2)
      ..scale(size.width / 100);
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 9;
    for (var n = 0; n < _hairs; n++) {
      final at = n / (_hairs - 1) * 4;
      final i = math.min(3, at.floor());
      canvas
        ..save()
        ..rotate(-n / (_hairs - 1) * math.pi / 2)
        ..drawOval(Rect.fromCenter(center: Offset.zero, width: 85, height: 63), pen..color = mixPaint(paints[i + 1], paints[i], at - i))
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_HairsPainter old) => old.paints != paints;
}
