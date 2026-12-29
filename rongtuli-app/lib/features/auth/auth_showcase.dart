import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/logo/logo.dart';
import '../../widgets/motion/paint_ribbon.dart';

/// Two soft lights on the dark panels of the sign-in pages.
class AuthGlow extends StatelessWidget {
  const AuthGlow({super.key});

  @override
  Widget build(BuildContext context) {
    final paints = context.c.paints;
    BoxDecoration light(Alignment at, Color colour) => BoxDecoration(gradient: RadialGradient(center: at, radius: 0.9, colors: [colour, colour.withValues(alpha: 0)]));
    return DecoratedBox(
      decoration: light(const Alignment(-1.1, -1.2), paints[0].withValues(alpha: 0.6)),
      child: DecoratedBox(decoration: light(const Alignment(1.1, 1.2), paints[2].withValues(alpha: 0.4))),
    );
  }
}

/// Beside the sign-in form on laptops: made-up artworks floating over moving paint.
class AuthShowcase extends StatefulWidget {
  const AuthShowcase({super.key});

  @override
  State<AuthShowcase> createState() => _AuthShowcaseState();
}

class _AuthShowcaseState extends State<AuthShowcase> with SingleTickerProviderStateMixin {
  late final _float = AnimationController(vsync: this, duration: const Duration(seconds: 7));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _float.stop() : _float.repeat();
  }

  @override
  void dispose() {
    _float.dispose();
    super.dispose();
  }

  /// Up and down by a few pixels, each thing at its own moment.
  Widget _drift(double start, Widget child) => AnimatedBuilder(
        animation: _float,
        builder: (_, child) => Transform.translate(offset: Offset(0, -6 + 6 * math.cos((_float.value + start) * 2 * math.pi)), child: child),
        child: child,
      );

  @override
  Widget build(BuildContext context) {
    final paints = context.c.paints;
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: night, borderRadius: BorderRadius.circular(32), boxShadow: context.c.popShadow()),
      child: Stack(fit: StackFit.expand, children: [
        const AuthGlow(),
        PaintRibbon(
          fade: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF000000), Color(0xFF000000), Color(0x00000000), Color(0x00000000)], stops: [0, 0.5, 0.72, 1]),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Padding(padding: EdgeInsets.all(36), child: Logo(markSize: 34, size: 20, colour: Colors.white)),
            Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 36), child: ExcludeSemantics(child: LayoutBuilder(builder: (_, box) => _art(context, box.biggest))))),
            Padding(
              padding: const EdgeInsets.fromLTRB(36, 24, 36, 36),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Make it. Show it.', style: context.title(42, colour: Colors.white)),
                ShaderMask(shaderCallback: LinearGradient(colors: [paints[4], paints[3], paints[2]]).createShader, child: Text('Sell it.', style: context.title(42, colour: Colors.white))),
                const SizedBox(height: 12),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 448),
                  child: Text('A home for independent artists. Share your work, sell originals and prints, and take commissions from people who love what you make.',
                      style: context.text(15, colour: Colors.white.withValues(alpha: 0.7), height: 1.6)),
                ),
                const SizedBox(height: 24),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final word in const ['AI art is always labelled', 'Secure checkout', 'Fair, simple fees'])
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.05), borderRadius: BorderRadius.circular(99), border: Border.all(color: Colors.white.withValues(alpha: 0.15))),
                      child: Text(word, style: context.text(12, weight: 600, colour: Colors.white.withValues(alpha: 0.8))),
                    ),
                ]),
              ]),
            ),
          ]),
        ),
      ]),
    );
  }

  Widget _art(BuildContext context, Size s) {
    Widget dot(double size, Color colour) => DecoratedBox(decoration: BoxDecoration(color: colour, shape: BoxShape.circle), child: SizedBox.square(dimension: size));
    Widget tile({double? left, double? right, required double top, required double width, required double turn, required double start, Gradient? paint, Color? colour, List<Widget> extra = const []}) => Positioned(
          left: left == null ? null : left * s.width,
          right: right == null ? null : right * s.width,
          top: top * s.height,
          width: width * s.width,
          child: _drift(
            start,
            Transform.rotate(
              angle: turn * math.pi / 180,
              child: AspectRatio(
                aspectRatio: 3 / 4,
                child: Container(
                  foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(24), border: Border.all(color: Colors.white.withValues(alpha: 0.9), width: 4)),
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(color: colour, gradient: paint, borderRadius: BorderRadius.circular(24), boxShadow: const [BoxShadow(color: Color(0x99000000), blurRadius: 50, spreadRadius: -18, offset: Offset(0, 24))]),
                  child: Stack(clipBehavior: Clip.none, children: extra),
                ),
              ),
            ),
          ),
        );
    Widget note(String mark, Color markColour, Color markBack, String text) => Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.95), borderRadius: BorderRadius.circular(16), boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 25, offset: Offset(0, 14))]),
          child: Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [
            Container(width: 28, height: 28, alignment: Alignment.center, decoration: BoxDecoration(color: markBack, shape: BoxShape.circle), child: Text(mark, style: context.text(14, weight: 700, colour: markColour, height: 1))),
            Text(text, style: context.text(14, weight: 600, colour: night)),
          ]),
        );
    const green = Color(0xFF2E7D63), sand = Color(0xFFEAD9B8);
    return Stack(clipBehavior: Clip.none, children: [
      tile(
        left: 0.06, top: 0.06, width: 0.38, turn: -6, start: 0,
        paint: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF262A63), Color(0xFF5546DA), Color(0xFFE2698D)]),
        extra: [Positioned(right: 16, top: 20, child: dot(40, const Color(0xFFF8D778)))],
      ),
      tile(
        right: 0.06, top: 0.12, width: 0.36, turn: 5, start: 0.3,
        paint: const SweepGradient(center: Alignment(0.2, 0.1), colors: [Color(0xFFE8542E), Color(0xFFF3C24A), Color(0xFF7F6FD0), Color(0xFF3B35D6), Color(0xFFD8505A), Color(0xFFE8542E)]),
      ),
      tile(
        left: 0.16, top: 0.46, width: 0.34, turn: 3, start: 0.57,
        colour: const Color(0xFFF1E6D2),
        extra: [Positioned(right: 12, top: 24, child: dot(48, const Color(0xFFE3572F))), Positioned(left: -16, bottom: 16, child: dot(80, const Color(0xFF3A34D4)))],
      ),
      tile(
        right: 0.10, top: 0.52, width: 0.32, turn: -4, start: 0.14,
        paint: const LinearGradient(begin: Alignment.topLeft, end: Alignment(-0.55, -0.72), tileMode: TileMode.repeated, colors: [green, green, sand, sand], stops: [0, 0.5, 0.5, 1]),
      ),
      Positioned(left: 0.02 * s.width, bottom: 0.08 * s.height, child: _drift(0.43, note('♥', const Color(0xFFE2698D), const Color(0xFFFDE4E8), 'New sale · Print, A3'))),
      Positioned(right: 0, top: 0.4 * s.height, child: _drift(0.71, note('✓', const Color(0xFF1F7A49), const Color(0xFFE1F3E8), 'Commission accepted'))),
    ]);
  }
}
