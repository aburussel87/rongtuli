/// The little paintings on the answers, stroke by stroke in the order they are painted, on a 240 × 150
/// canvas. `frontend/src/components/painted/scenes.ts` has the same ones: change both.
library;

import 'dart:ui';

class Stroke {
  const Stroke(this.paint, this.width, this.d)
      : dab = false,
        x = 0,
        y = 0;

  /// A dab of the brush: it grows instead of being drawn along.
  const Stroke.dab(this.paint, this.width, this.x, this.y)
      : dab = true,
        d = '';

  /// Which of the theme's five paints, from 1.
  final int paint;
  final double width, x, y;
  final String d;
  final bool dab;

  static final _part = RegExp(r'([MLC])([^MLC]*)');
  static final _number = RegExp(r'-?[\d.]+');

  /// Reads the absolute M, L and C that the scenes are written with.
  Path get path {
    final path = Path();
    for (final part in _part.allMatches(d)) {
      final n = [for (final m in _number.allMatches(part[2]!)) double.parse(m[0]!)];
      switch (part[1]) {
        case 'M':
          path.moveTo(n[0], n[1]);
        case 'L':
          path.lineTo(n[0], n[1]);
        default:
          for (var i = 0; i + 5 < n.length; i += 6) {
            path.cubicTo(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5]);
          }
      }
    }
    return path;
  }
}

enum Scene {
  /// Hills under a sun, in broad strokes.
  hand([
    Stroke.dab(5, 30, 186, 34),
    Stroke(4, 15, 'M34 52 C80 30 118 62 158 46'),
    Stroke(3, 19, 'M22 76 C74 50 138 92 218 62'),
    Stroke(2, 23, 'M20 101 C72 74 132 116 220 88'),
    Stroke(1, 27, 'M22 127 C78 104 140 138 218 115'),
  ]),
  /// A curve with its handles on a tablet.
  digital([
    Stroke(1, 6, 'M54 24 L186 24 C195 24 200 29 200 38 L200 112 C200 121 195 126 186 126 L54 126 C45 126 40 121 40 112 L40 38 C40 29 45 24 54 24'),
    Stroke(3, 11, 'M64 102 C86 26 132 138 176 48'),
    Stroke(2, 3, 'M64 102 L82 50'),
    Stroke(2, 3, 'M176 48 L156 104'),
    Stroke.dab(5, 11, 82, 50),
    Stroke.dab(5, 11, 156, 104),
    Stroke.dab(4, 15, 64, 102),
    Stroke.dab(4, 15, 176, 48),
  ]),
  /// Sparks thrown out by a machine.
  ai([
    Stroke(1, 4, 'M28 66 C62 6 178 2 214 74'),
    Stroke(4, 4, 'M212 92 C178 148 74 150 30 86'),
    Stroke(2, 8, 'M120 24 C124 58 136 71 172 75 C136 79 124 92 120 126 C116 92 104 79 68 75 C104 71 116 58 120 24'),
    Stroke(5, 6, 'M190 20 C192 33 195 36 208 38 C195 40 192 43 190 56 C188 43 185 40 172 38 C185 36 188 33 190 20'),
    Stroke(3, 6, 'M54 94 C56 107 59 110 72 112 C59 114 56 117 54 130 C52 117 49 114 36 112 C49 110 52 107 54 94'),
  ]),
  /// The artist's own signature.
  mine([
    Stroke(1, 8, 'M32 98 C50 26 78 26 68 78 C60 118 86 106 100 72 C108 52 120 62 112 86 C108 106 128 98 140 74 C148 58 160 70 153 86 C148 100 172 94 206 58'),
    Stroke(4, 10, 'M38 128 C90 114 150 130 208 114'),
    Stroke.dab(5, 16, 206, 34),
  ]);

  const Scene(this.strokes);
  final List<Stroke> strokes;
  static const size = Size(240, 150);
}
