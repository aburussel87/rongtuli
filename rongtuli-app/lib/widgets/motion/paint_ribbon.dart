import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'ribbon.dart';
import 'ribbon_view.dart';

/// Wet paint that follows the mouse or a finger over its area, and paints by itself when left alone.
class PaintRibbon extends StatefulWidget {
  const PaintRibbon({super.key, required this.fade, required this.child});

  /// Where the paint fades out, to keep clear of the words.
  final Gradient fade;
  final Widget child;

  @override
  State<PaintRibbon> createState() => _PaintRibbonState();
}

class _PaintRibbonState extends State<PaintRibbon> {
  final _rest = Stopwatch();
  Offset _at = Offset.zero;

  void _follow(PointerEvent e) {
    _at = e.localPosition;
    _rest
      ..reset()
      ..start();
  }

  Offset _hand(double now, Size s) => _rest.isRunning && _rest.elapsedMilliseconds < 1800
      ? _at
      : Offset(s.width * (0.7 + 0.3 * math.sin(now / 760)), s.height * (0.55 + 0.42 * math.sin(now / 510 + 1)));

  @override
  Widget build(BuildContext context) => Listener(
        onPointerHover: _follow,
        onPointerMove: _follow,
        child: Stack(children: [
          Positioned.fill(
            child: ExcludeSemantics(
              child: ShaderMask(
                blendMode: BlendMode.dstIn,
                shaderCallback: widget.fade.createShader,
                child: RibbonView(() => Ribbon(brush: broad, hand: _hand)),
              ),
            ),
          ),
          widget.child,
        ]),
      );
}
