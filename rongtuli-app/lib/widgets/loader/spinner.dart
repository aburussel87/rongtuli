import 'package:flutter/widgets.dart';

/// The small one, inside buttons and lines of text: the same infinity sign, in the text's own colour.
class Spinner extends StatefulWidget {
  const Spinner({super.key, this.size = 20, this.colour});
  final double size;
  final Color? colour;

  @override
  State<Spinner> createState() => _SpinnerState();
}

class _SpinnerState extends State<Spinner> with SingleTickerProviderStateMixin {
  late final _turn = AnimationController(vsync: this, duration: const Duration(milliseconds: 1200))..repeat();

  @override
  void dispose() {
    _turn.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'Loading',
        child: CustomPaint(size: Size.square(widget.size), painter: _SpinnerPainter(_turn, widget.colour ?? DefaultTextStyle.of(context).style.color!)),
      );
}

class _SpinnerPainter extends CustomPainter {
  _SpinnerPainter(this.turn, this.colour) : super(repaint: turn);
  final Animation<double> turn;
  final Color colour;

  static final _sign = Path()
    ..moveTo(12, 12)
    ..cubicTo(9.5, 8.5, 7.8, 7.5, 6, 7.5)
    ..arcToPoint(const Offset(6, 16.5), radius: const Radius.circular(4.5), clockwise: false)
    ..cubicTo(7.8, 16.5, 9.5, 15.5, 12, 12)
    ..cubicTo(14.5, 8.5, 16.2, 7.5, 18, 7.5)
    ..arcToPoint(const Offset(18, 16.5), radius: const Radius.circular(4.5))
    ..cubicTo(16.2, 16.5, 14.5, 15.5, 12, 12)
    ..close();
  static final _measure = _sign.computeMetrics().first;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(_sign, pen..color = colour.withValues(alpha: colour.a * 0.28));
    final whole = _measure.length;
    final from = turn.value * whole;
    final to = from + whole * 0.35;
    pen.color = colour;
    canvas.drawPath(_measure.extractPath(from, to.clamp(0, whole)), pen);
    if (to > whole) canvas.drawPath(_measure.extractPath(0, to - whole), pen);
  }

  @override
  bool shouldRepaint(_SpinnerPainter old) => old.colour != colour;
}
