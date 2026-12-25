import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/rendering.dart';

/// One hair of the brush. See frontend/src/components/motion/ribbon.ts, which this follows line by line.
class Bristle {
  const Bristle({required this.pull, required this.drag, required this.width, required this.side, required this.paint});

  /// How it follows the hand.
  final double pull, drag;
  final double width;

  /// How far to the side of the hand it sits.
  final double side;

  /// 0 to 4: one of the five paints, or a blend of two when in between.
  final double paint;
}

/// One broad bristle for each paint.
final broad = [
  for (final (i, width) in const [58.0, 42.0, 29.0, 17.0, 8.0].indexed)
    Bristle(pull: const [0.045, 0.055, 0.066, 0.078, 0.09][i], drag: 0.86 - i * 0.01, width: width, side: (i - 2) * 14, paint: i.toDouble()),
];

/// Many fine hairs across a band this wide, their paints melting into each other.
List<Bristle> silk(int hairs, double band) => [
      for (var i = 0; i < hairs; i++)
        if (i / (hairs - 1) case final at) Bristle(pull: 0.075 + at * 0.02, drag: 0.84, width: band / hairs * 1.9, side: (at - 0.5) * band, paint: at * 4),
    ];

typedef Hand = Offset Function(double now, Size size);

class _Hair {
  _Hair(this.at);
  Offset at;
  Offset speed = Offset.zero;
  final trail = <Offset>[];
}

/// A wet, five-coloured ribbon that follows a hand. Times are in milliseconds.
class Ribbon {
  Ribbon({required this.brush, required this.hand, this.angle, this.gap, this.scaleOf, this.grip = 1, this.length = 90});

  static const _step = 16.0;

  final List<Bristle> brush;
  final Hand hand;

  /// Which way the brush is held. Turning it twists the ribbon.
  final double Function(double now)? angle;

  /// Where the ribbon crosses itself, the newer part passes over the older one with a gap this wide.
  final double? gap;
  final double Function(double width)? scaleOf;
  final double grip;

  /// How many steps of paint stay wet.
  final int length;

  Size _size = Size.zero;
  double _scale = 1;
  double _clock = 0;
  List<_Hair> _hairs = [];

  /// Starts with paint already there, up to this very moment.
  void _start(Size size, double now) {
    _size = size;
    _scale = scaleOf?.call(size.width) ?? 1;
    final before = now - (length + 60) * _step;
    _hairs = [for (final _ in brush) _Hair(hand(before, size))];
    for (var t = before; t < now; t += _step) {
      _move(t);
    }
    _clock = now;
  }

  /// The same pace on a 60 Hz and a 120 Hz screen.
  void advance(double now, Size size) {
    if (size != _size) return _start(size, now);
    if (now - _clock > 1000) _clock = now - _step; // The app was in the background.
    while (now - _clock > _step - 2) {
      _clock += _step;
      _move(_clock);
    }
  }

  void _move(double now) {
    final to = hand(now, _size);
    final held = angle?.call(now) ?? math.pi / 2;
    final across = Offset(math.cos(held), math.sin(held)) * _scale;
    for (final (i, hair) in _hairs.indexed) {
      final b = brush[i];
      hair.speed = (hair.speed + (to + across * b.side - hair.at) * (b.pull * grip)) * b.drag;
      hair.at += hair.speed;
      hair.trail.add(hair.at);
      if (hair.trail.length > length) hair.trail.removeAt(0);
    }
  }

  void paint(Canvas canvas, List<Color> colours) {
    if (_hairs.isEmpty) return;
    final points = _hairs.first.trail.length;
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    void stroke(int i, int p, [double part = 1]) {
      final trail = _hairs[i].trail;
      pen
        ..color = colours[i]
        ..strokeWidth = (brush[i].width * math.max(0, math.sin(p / trail.length * math.pi * 0.8)) + 0.5) * _scale;
      canvas.drawLine(trail[p - 1], Offset.lerp(trail[p - 1], trail[p], part)!, pen);
    }

    if (gap == null) {
      for (var i = 0; i < brush.length; i++) {
        for (var p = 1; p < points; p++) {
          stroke(i, p);
        }
      }
      return;
    }
    // The hairs at the sides end a little sooner, so the front is round.
    final edge = brush.first.side.abs();
    final ends = [for (final b in brush) points - 1 - 8 * (1 - math.sqrt(math.max(0, 1 - math.pow(b.side.abs() / edge, 2))))];
    canvas.saveLayer(Offset.zero & _size, Paint());
    for (var p = 1; p < points; p++) {
      _wipe(canvas, p + 9);
      for (var i = 0; i < brush.length; i++) {
        if (p - 1 < ends[i]) stroke(i, p, math.min(1, ends[i] - p + 1));
      }
    }
    canvas.restore();
  }

  /// Whether the ribbon at `p` lies over a much older part of itself.
  bool _crosses(int p) {
    final trail = _hairs[_hairs.length >> 1].trail;
    final reach = brush.first.side.abs() * 2.2 * _scale;
    for (var old = p - 25; old > 0; old -= 3) {
      if ((trail[p] - trail[old]).distance < reach) return true;
    }
    return false;
  }

  /// Wipes what lies under the ribbon a little ahead of where it is being painted.
  void _wipe(Canvas canvas, int p) {
    final (first, last) = (_hairs.first.trail, _hairs.last.trail);
    if (p >= first.length - 4 || !_crosses(p)) return;
    final patch = Path()..addPolygon([first[p - 1], first[p], last[p], last[p - 1]], true);
    final cloth = Paint()..blendMode = BlendMode.clear;
    canvas
      ..drawPath(patch, cloth)
      ..drawPath(patch, cloth..style = PaintingStyle.stroke..strokeWidth = gap! * 2 * _scale);
  }
}
