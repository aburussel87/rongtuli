import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../ui/ui.dart';
import 'painted_scene.dart';
import 'scenes.dart';

/// `paints`: the two its canvas is tinted with, from 1.
typedef PaintedAnswer = ({String label, String note, Scene scene, (int, int) paints});

/// An answer: a canvas with a painting, which floods with paint when it is picked.
class AnswerCard extends StatefulWidget {
  const AnswerCard(this.answer, {super.key, required this.delay, required this.picked, required this.onTap});
  final PaintedAnswer answer;
  final Duration delay;

  /// Null: nothing is picked yet. False: the other one is.
  final bool? picked;
  final VoidCallback onTap;

  @override
  State<AnswerCard> createState() => _AnswerCardState();
}

class _AnswerCardState extends State<AnswerCard> {
  int _turn = 0;

  /// Where the finger or mouse went down: the paint comes from there.
  Offset? _touched;

  @override
  Widget build(BuildContext context) {
    final (c, a, wide) = (context.c, widget.answer, context.isWide);
    final still = MediaQuery.disableAnimationsOf(context);
    final (from, to) = (c.paints[a.paints.$1 - 1], c.paints[a.paints.$2 - 1]);
    final on = widget.picked ?? false;
    final scene = PaintedScene(a.scene, turn: _turn, delay: widget.delay);
    final words = Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: wide ? CrossAxisAlignment.center : CrossAxisAlignment.start, spacing: 4, children: [
      Text(a.label, textAlign: wide ? TextAlign.center : TextAlign.start, style: context.title(wide ? 20 : 18, colour: on ? Colors.white : c.ink)),
      Text(a.note, textAlign: wide ? TextAlign.center : TextAlign.start, style: context.text(14, colour: on ? Colors.white.withValues(alpha: 0.85) : c.muted)),
    ]);
    BoxDecoration tint(Alignment at, Color colour, double strength) =>
        BoxDecoration(gradient: RadialGradient(center: at, radius: 1.1, colors: [colour.withValues(alpha: strength), colour.withValues(alpha: 0)]));
    final canvas = Padding(padding: wide ? const EdgeInsets.symmetric(horizontal: 40, vertical: 28) : const EdgeInsets.symmetric(horizontal: 12, vertical: 20), child: Center(child: scene));
    return MouseRegion(
      onEnter: (_) => setState(() => _turn++),
      child: Listener(
        onPointerDown: (e) => _touched = e.localPosition,
        child: AnimatedOpacity(
          opacity: widget.picked == false ? 0.35 : 1,
          duration: const Duration(milliseconds: 300),
          child: AnimatedScale(
            scale: widget.picked == false ? 0.97 : 1,
            duration: const Duration(milliseconds: 300),
            child: Tap(
              label: '${a.label}. ${a.note}',
              radius: cardRadius,
              shrink: 0.98,
              onTap: widget.onTap,
              child: ExcludeSemantics(
                child: TulioCard(
                  clip: true,
                  child: DecoratedBox(
                    decoration: tint(const Alignment(-0.6, -0.8), from, 0.2),
                    child: DecoratedBox(
                      decoration: tint(const Alignment(0.8, 1), to, 0.22),
                      child: TweenAnimationBuilder<double>(
                    tween: Tween(end: on ? 1 : 0),
                    duration: still ? Duration.zero : const Duration(milliseconds: 550),
                    curve: Curves.easeInCubic,
                    builder: (context, t, child) => CustomPaint(painter: _FloodPainter(t, _touched, from, to), child: child),
                    child: wide
                        ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [canvas, Padding(padding: const EdgeInsets.all(20), child: words)])
                        : IntrinsicHeight(
                            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                              Expanded(flex: 42, child: canvas),
                              Expanded(flex: 58, child: Align(alignment: Alignment.centerLeft, child: Padding(padding: const EdgeInsets.all(16), child: words))),
                            ]),
                          ),
                  ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _FloodPainter extends CustomPainter {
  _FloodPainter(this.t, this.from, this.first, this.second);
  final double t;
  final Offset? from;
  final Color first, second;

  @override
  void paint(Canvas canvas, Size size) {
    if (t == 0) return;
    final reach = sqrt(size.width * size.width + size.height * size.height);
    canvas.drawCircle(from ?? size.center(Offset.zero), reach * t, Paint()..shader = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [first, second]).createShader(Offset.zero & size));
  }

  @override
  bool shouldRepaint(_FloodPainter old) => old.t != t;
}
