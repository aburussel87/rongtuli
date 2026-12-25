import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/colour.dart';
import '../../core/theme/theme.dart';
import 'ribbon.dart';

/// Shows a ribbon and keeps it moving. It rests while its page is hidden, and stands still for people
/// who prefer less motion.
class RibbonView extends StatefulWidget {
  const RibbonView(this.create, {super.key});
  final Ribbon Function() create;

  @override
  State<RibbonView> createState() => _RibbonViewState();
}

class _RibbonViewState extends State<RibbonView> with SingleTickerProviderStateMixin {
  late final Ribbon _ribbon = widget.create();
  late final Ticker _ticker = createTicker((t) => _now.value = _start + t.inMicroseconds / 1000);

  /// All loaders are at the same point, so one taking over from another doesn't jump.
  final double _start = DateTime.now().millisecondsSinceEpoch % 10000000;
  late final _now = ValueNotifier<double>(_start);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final still = MediaQuery.disableAnimationsOf(context);
    if (still && _ticker.isActive) _ticker.stop();
    if (!still && !_ticker.isActive) _ticker.start();
  }

  @override
  void dispose() {
    _ticker.dispose();
    _now.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final pure = context.c.paints;
    final colours = [
      for (final b in _ribbon.brush)
        if (math.min(3, b.paint.floor()) case final i) mixPaint(pure[i + 1], pure[i], b.paint - i),
    ];
    return RepaintBoundary(child: CustomPaint(size: Size.infinite, painter: _RibbonPainter(_ribbon, colours, _now)));
  }
}

class _RibbonPainter extends CustomPainter {
  _RibbonPainter(this.ribbon, this.colours, this.now) : super(repaint: now);
  final Ribbon ribbon;
  final List<Color> colours;
  final ValueNotifier<double> now;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    ribbon
      ..advance(now.value, size)
      ..paint(canvas, colours);
  }

  @override
  bool shouldRepaint(_RibbonPainter old) => old.colours != colours;
}
