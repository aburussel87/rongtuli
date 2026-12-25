import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../motion/ribbon.dart';
import '../motion/ribbon_view.dart';

/// What every loader shows: the home page's ribbon of wet paint, here in fine silk hairs. It glides
/// round an infinity sign, twisting once on the way, and passes over itself in the middle.
/// To change the loading picture everywhere, change this file.
class LoaderPicture extends StatelessWidget {
  const LoaderPicture({super.key});

  static const _round = 2600; // Milliseconds to go once round the sign.
  static final _hairs = silk(22, 84);

  static Offset _infinity(double now, Size s) {
    final t = now / _round * 2 * math.pi;
    final k = 1 + math.pow(math.sin(t), 2);
    return Offset(s.width * (0.5 + 0.41 * math.cos(t) / k), s.height * (0.5 + 0.62 * math.sin(t) * math.cos(t) / k));
  }

  @override
  Widget build(BuildContext context) => RibbonView(
        () => Ribbon(
          brush: _hairs,
          hand: _infinity,
          angle: (now) => math.pi / 2 - now / _round * 2 * math.pi,
          gap: 9,
          scaleOf: (w) => w / 640,
          grip: 2.4,
          length: 118,
        ),
      );
}
