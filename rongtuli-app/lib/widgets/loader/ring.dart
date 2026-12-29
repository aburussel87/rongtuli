import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// What every loader shows: a fine ring with a tail that fades out, turning evenly. The same as ring.tsx on the
/// website. To change the loading picture everywhere, change this file.
class Ring extends StatefulWidget {
  const Ring({super.key, required this.size, required this.colour});
  final double size;
  final Color colour;

  @override
  State<Ring> createState() => _RingState();
}

class _RingState extends State<Ring> with SingleTickerProviderStateMixin {
  // Less motion: slower, but never still. A ring that stands still looks stuck.
  late final _turn = AnimationController(vsync: this, animationBehavior: AnimationBehavior.preserve);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final round = Duration(seconds: MediaQuery.disableAnimationsOf(context) ? 3 : 1);
    if (_turn.duration == round) return;
    _turn
      ..duration = round
      ..repeat();
  }

  @override
  void dispose() {
    _turn.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
        child: RotationTransition(turns: _turn, child: CustomPaint(size: Size.square(widget.size), painter: _RingPainter(widget.colour))),
      );
}

class _RingPainter extends CustomPainter {
  const _RingPainter(this.colour);
  final Color colour;
  static const _pen = 2.0;

  @override
  void paint(Canvas canvas, Size size) {
    final box = (Offset.zero & size).deflate(_pen / 2);
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = _pen;
    canvas.drawOval(box, line..color = colour.withValues(alpha: colour.a * 0.15));
    // Starts at the top: the line fading in, then its round front end.
    canvas.save();
    canvas.translate(size.width / 2, size.height / 2);
    canvas.rotate(-math.pi / 2);
    final centred = Rect.fromCircle(center: Offset.zero, radius: box.width / 2);
    line
      ..color = const Color(0xFF000000)
      ..shader = SweepGradient(colors: [colour.withValues(alpha: 0), colour.withValues(alpha: 0), colour], stops: const [0, 0.25, 1]).createShader(centred);
    canvas.drawOval(centred, line);
    canvas.drawCircle(Offset(box.width / 2, 0), _pen / 2, Paint()..color = colour);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_RingPainter old) => old.colour != colour;
}
