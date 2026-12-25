import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// Tulio's picture: a brush on a wave of paint that keeps flowing by.
class BrandMark extends StatefulWidget {
  const BrandMark({super.key, this.size = 28});
  final double size;

  @override
  State<BrandMark> createState() => _BrandMarkState();
}

class _BrandMarkState extends State<BrandMark> with SingleTickerProviderStateMixin {
  late final _flow = AnimationController(vsync: this, duration: const Duration(seconds: 3));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _flow.stop() : _flow.repeat();
  }

  @override
  void dispose() {
    _flow.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(child: CustomPaint(size: Size.square(widget.size), painter: _MarkPainter(_flow)));
}

class _MarkPainter extends CustomPainter {
  _MarkPainter(this.flow) : super(repaint: flow);
  final Animation<double> flow;

  static const _box = Rect.fromLTWH(0, 0, 64, 64);
  static const _band = Rect.fromLTRB(6, 30, 50, 60);
  static final _back = Paint()
    ..shader = const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF5A50EE), Color(0xFF2C2596)]).createShader(_box);
  static const _solid = Color(0xFFFFFFFF), _none = Color(0x00FFFFFF);

  /// The stroke fades in and out at its ends, so the wave can pass through.
  static final _ends = Paint()
    ..blendMode = BlendMode.dstIn
    ..shader = const LinearGradient(colors: [_none, _solid, _solid, _none], stops: [0, 0.18, 0.86, 1]).createShader(_band);
  static final _colours = const LinearGradient(colors: [Color(0xFFF6C445), Color(0xFFEF6A3A), Color(0xFFE5578F)]).createShader(_band);
  static final _handle = Paint()
    ..color = _solid
    ..strokeWidth = 5
    ..strokeCap = StrokeCap.round;
  static final _ferrule = Path()..addPolygon(const [Offset(38.6, 24.2), Offset(43, 27.7), Offset(40.4, 31), Offset(36, 27.5)], true);
  static final _tip = Path()
    ..moveTo(36, 27.5)
    ..lineTo(40.4, 31)
    ..relativeCubicTo(-2.2, 4.6, -5.6, 7.5, -10.6, 9.1)
    ..relativeCubicTo(-.9, .3, -1.6, -.6, -1.1, -1.4)
    ..relativeCubicTo(2.7, -4.6, 4.3, -8.2, 7.3, -11.2)
    ..close();

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..scale(size.width / 64)
      ..drawRRect(RRect.fromRectAndRadius(_box, const Radius.circular(15)), _back)
      ..saveLayer(_band, Paint());
    // One wavelength is 24, and the wave runs by exactly that.
    final wave = Path()..moveTo(-19 - 24 * flow.value, 44);
    for (var i = 0; i < 8; i++) {
      wave.relativeQuadraticBezierTo(6, i.isEven ? -6 : 6, 12, 0);
    }
    canvas
      ..drawPath(
          wave,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = 7
            ..shader = _colours)
      ..drawRect(_band, _ends)
      ..restore()
      // The brush rides on it without lifting.
      ..translate(0, -3 * math.sin(flow.value * 2 * math.pi))
      ..drawLine(const Offset(53, 9), const Offset(39.5, 26), _handle)
      ..drawPath(_ferrule, Paint()..color = const Color(0xFFC9C5F7))
      ..drawPath(_tip, Paint()..color = const Color(0xFFF6C445));
  }

  @override
  bool shouldRepaint(_MarkPainter old) => false;
}
