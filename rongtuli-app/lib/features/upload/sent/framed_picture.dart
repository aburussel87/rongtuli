import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../../../core/theme/theme.dart';
import '../../../widgets/picture/picture.dart';
import '../../artworks/models.dart';

/// How the frame around an uploaded picture moves.
enum FrameLook { public, ai, team, declined }

/// The uploaded picture in a frame: swinging on its nail with our team, under a moving light with the AI, straight once public.
class FramedPicture extends StatefulWidget {
  const FramedPicture(this.image, this.look, {super.key, required this.label});
  final ArtImage? image;
  final FrameLook look;
  final String label;

  @override
  State<FramedPicture> createState() => _FramedPictureState();
}

class _FramedPictureState extends State<FramedPicture> with TickerProviderStateMixin {
  late final _loop = AnimationController(vsync: this, duration: const Duration(milliseconds: 2500));
  late final _hang = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100));

  /// From high and crooked to straight, past the middle twice.
  static final _swing = TweenSequence<double>([
    TweenSequenceItem(tween: Tween(begin: -9.0, end: 4.0).chain(CurveTween(curve: Curves.easeOut)), weight: 55),
    TweenSequenceItem(tween: Tween(begin: 4.0, end: -1.5).chain(CurveTween(curve: Curves.easeInOut)), weight: 23),
    TweenSequenceItem(tween: Tween(begin: -1.5, end: 0.0).chain(CurveTween(curve: Curves.easeInOut)), weight: 22),
  ]);

  bool get _still => MediaQuery.disableAnimationsOf(context);

  void _move() {
    if (_still) {
      _loop.stop();
      _hang.value = 1;
      return;
    }
    _loop.duration = Duration(milliseconds: switch (widget.look) { FrameLook.ai => 2300, FrameLook.team => 5000, _ => 7000 });
    widget.look == FrameLook.declined ? _loop.stop() : _loop.repeat();
    if (widget.look == FrameLook.public) _hang.forward(from: 0);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_loop.isAnimating) _move();
  }

  @override
  void didUpdateWidget(FramedPicture old) {
    super.didUpdateWidget(old);
    if (old.look != widget.look) _move();
  }

  @override
  void dispose() {
    _loop.dispose();
    _hang.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final (c, look, image) = (context.c, widget.look, widget.image);
    final picture = image == null
        ? const SizedBox(width: 192, height: 140)
        : ConstrainedBox(
            constraints: BoxConstraints(maxWidth: 380, maxHeight: MediaQuery.sizeOf(context).height * 0.42),
            child: AspectRatio(aspectRatio: image.width / image.height, child: Picture(image.url, alt: widget.label)),
          );
    return AnimatedBuilder(
      animation: Listenable.merge([_loop, _hang]),
      child: ClipRRect(borderRadius: BorderRadius.circular(4), child: ColoredBox(color: c.surface, child: picture)),
      builder: (context, child) {
        final degrees = switch (look) {
          FrameLook.team => _still ? 0.0 : -1.6 * cos(_loop.value * 2 * pi),
          FrameLook.public => _swing.evaluate(_hang),
          FrameLook.declined => -4.0,
          FrameLook.ai => 0.0,
        };
        final arriving = look == FrameLook.public ? Curves.easeOut.transform((_hang.value / 0.55).clamp(0, 1)) : 1.0;
        final paints = look == FrameLook.declined ? [c.muted, c.line] : c.paints;
        final colours = [paints.first, paints[paints.length ~/ 2], paints.last, paints[paints.length ~/ 2], paints.first];
        return Opacity(
          opacity: arriving,
          child: Transform.translate(
            offset: Offset(0, -40 * (1 - arriving)),
            child: Transform.rotate(
              angle: degrees * pi / 180,
              alignment: Alignment.topCenter,
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                CustomPaint(size: const Size(66, 27), painter: _NailPainter(c.ink, c.muted)),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    gradient: LinearGradient(colors: colours, tileMode: TileMode.repeated, transform: _Slide(-_loop.value * 2)),
                    boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.16), blurRadius: 28, offset: const Offset(0, 12))],
                  ),
                  foregroundDecoration: look != FrameLook.ai || _still
                      ? null
                      : BoxDecoration(
                          borderRadius: BorderRadius.circular(10),
                          gradient: LinearGradient(
                            begin: const Alignment(-1, -0.2),
                            end: const Alignment(1, 0.2),
                            colors: [Colors.white.withValues(alpha: 0), Colors.white.withValues(alpha: 0.4), Colors.white.withValues(alpha: 0)],
                            stops: const [0.35, 0.5, 0.65],
                            transform: _Slide(Curves.easeInOut.transform(_loop.value) * 2 - 1),
                          ),
                        ),
                  child: child,
                ),
              ]),
            ),
          ),
        );
      },
    );
  }
}

/// Moves a gradient sideways by a share of the width.
class _Slide extends GradientTransform {
  const _Slide(this.by);
  final double by;

  @override
  Matrix4 transform(Rect bounds, {TextDirection? textDirection}) => Matrix4.translationValues(bounds.width * by, 0, 0);
}

/// The nail, and the string that goes to the frame's corners.
class _NailPainter extends CustomPainter {
  _NailPainter(this.nail, this.string);
  final Color nail, string;

  @override
  void paint(Canvas canvas, Size size) {
    final top = Offset(size.width / 2, 5);
    final pen = Paint()
      ..color = string
      ..strokeWidth = 2;
    canvas
      ..drawLine(top, Offset(0, size.height), pen)
      ..drawLine(top, Offset(size.width, size.height), pen)
      ..drawCircle(top, 5, Paint()..color = nail);
  }

  @override
  bool shouldRepaint(_NailPainter old) => old.nail != nail || old.string != string;
}
