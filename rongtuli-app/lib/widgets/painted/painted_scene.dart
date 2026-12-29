import 'dart:math';
import 'dart:ui' show PathMetric;

import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'scenes.dart';

/// A small painting that a brush paints, and paints again when `turn` changes.
class PaintedScene extends StatefulWidget {
  const PaintedScene(this.scene, {super.key, this.turn = 0, this.delay = Duration.zero});
  final Scene scene;
  final int turn;
  final Duration delay;

  @override
  State<PaintedScene> createState() => _PaintedSceneState();
}

class _PaintedSceneState extends State<PaintedScene> with SingleTickerProviderStateMixin {
  static const _length = Duration(milliseconds: 1700);
  late final _time = AnimationController(vsync: this, duration: _length);
  late final _drawn = [for (final s in widget.scene.strokes) _Drawn(s)];
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (MediaQuery.disableAnimationsOf(context)) {
      _time.value = 1;
    } else {
      Future<void>.delayed(widget.delay, () {
        if (mounted) _time.forward();
      });
    }
  }

  @override
  void didUpdateWidget(PaintedScene old) {
    super.didUpdateWidget(old);
    if (old.turn != widget.turn && !MediaQuery.disableAnimationsOf(context)) _time.forward(from: 0);
  }

  @override
  void dispose() {
    _time.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AspectRatio(
        aspectRatio: Scene.size.aspectRatio,
        child: RepaintBoundary(child: CustomPaint(painter: _ScenePainter(_time, _drawn, context.c, bristles: widget.scene == Scene.hand))),
      );
}

/// A stroke with its measured path.
class _Drawn {
  _Drawn(this.stroke) : metric = stroke.dab ? null : stroke.path.computeMetrics().single;
  final Stroke stroke;
  final PathMetric? metric;

  /// Long strokes take longer, but not as much longer as they are.
  late final double share = 6 + sqrt(metric?.length ?? 0);
}

class _ScenePainter extends CustomPainter {
  _ScenePainter(this.time, this.strokes, this.c, {required this.bristles}) : super(repaint: time);
  final Animation<double> time;
  final List<_Drawn> strokes;
  final TulioColours c;
  final bool bristles;

  static Paint _pen(Color colour, double width) => Paint()
    ..color = colour
    ..style = PaintingStyle.stroke
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round
    ..strokeWidth = width;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / Scene.size.width);
    final done = time.value * strokes.fold(0.0, (sum, s) => sum + s.share);
    var before = 0.0;
    (Offset, Color)? tip;
    for (final d in strokes) {
      final part = Curves.easeInOutQuad.transform(((done - before) / d.share).clamp(0, 1));
      final painting = done > before && done < before + d.share;
      before += d.share;
      if (part == 0) break;
      final (s, colour) = (d.stroke, c.paints[d.stroke.paint - 1]);
      if (d.metric case final metric?) {
        final path = metric.extractPath(0, metric.length * part);
        canvas.drawPath(path, _pen(colour, s.width));
        if (bristles) _bristles(canvas, path, colour, s.width);
        if (painting) tip = (metric.getTangentForOffset(metric.length * part)!.position, colour);
      } else {
        canvas.drawCircle(Offset(s.x, s.y), s.width / 2 * part, Paint()..color = colour);
        if (painting) tip = (Offset(s.x, s.y), colour);
      }
    }
    if (tip case (final at, final wet)) _brush(canvas, at, wet);
  }

  /// Uneven edges and streaks, like bristles leave.
  void _bristles(Canvas canvas, Path path, Color colour, double width) {
    for (final (away, thick) in const [(-0.5, 0.12), (0.47, 0.16)]) {
      canvas.drawPath(path.shift(Offset(3, width * away)), _pen(colour, width * thick));
    }
    canvas.drawPath(path.shift(Offset(-2, width * 0.2)), _pen(Colors.white.withValues(alpha: 0.18), width * 0.1));
  }

  void _brush(Canvas canvas, Offset at, Color wet) {
    canvas
      ..save()
      ..translate(at.dx, at.dy)
      ..drawLine(const Offset(17, -17), const Offset(44, -44), _pen(c.ink, 5))
      ..drawLine(const Offset(11, -11), const Offset(17, -17), _pen(c.muted, 9)..strokeCap = StrokeCap.butt)
      ..drawPath(
        Path()
          ..cubicTo(-1, -7, 3, -13, 8, -14)
          ..lineTo(14, -8)
          ..cubicTo(13, -3, 7, 1, 0, 0),
        Paint()..color = wet,
      )
      ..restore();
  }

  @override
  bool shouldRepaint(_ScenePainter old) => old.c != c || old.strokes != strokes;
}
