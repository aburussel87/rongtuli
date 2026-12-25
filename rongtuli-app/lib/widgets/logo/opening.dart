import 'dart:ui' show lerpDouble;

import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'logo.dart';

/// The app opening: the picture appears, the name rolls out of it over a stroke of paint, and all of it
/// fades into the page, which has been loading behind it. A tap skips it.
///
/// Phones only, once per start. In a browser every refresh would play it; add `?opening` to see it there.
class Opening extends StatefulWidget {
  const Opening({super.key, this.play});
  final bool? play;

  @override
  State<Opening> createState() => _OpeningState();
}

class _OpeningState extends State<Opening> with TickerProviderStateMixin {
  static const _length = Duration(milliseconds: 1900), _longestStep = Duration(milliseconds: 50);
  static const _leave = 0.82;

  late final _time = AnimationController(vsync: this);
  late final Ticker _ticker = createTicker(_tick);
  Duration _last = Duration.zero;
  late bool _done = !(widget.play ?? (!kIsWeb || Uri.base.queryParameters.containsKey('opening')));

  Animation<double> _part(double from, double to, Curve curve) => CurvedAnimation(parent: _time, curve: Interval(from, to, curve: curve));
  late final _picture = _part(0, 0.24, Curves.easeOutCubic);
  late final _name = _part(0.2, 0.52, Curves.easeInOutCubic);
  late final _stroke = _part(0.3, 0.7, Curves.easeInOutCubic);
  late final _gone = _part(_leave, 1, Curves.easeOut);

  @override
  void initState() {
    super.initState();
    if (_done) return;
    _ticker.start();
  }

  /// The page being built behind it can hold up a frame for long. Then the animation waits, so no part
  /// of it is jumped over.
  void _tick(Duration now) {
    final step = now - _last;
    _last = now;
    _time.value += (step > _longestStep ? _longestStep : step).inMicroseconds / _length.inMicroseconds;
    if (_time.value == 1) _finish();
  }

  void _finish() {
    _ticker.stop();
    setState(() => _done = true);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_done && MediaQuery.disableAnimationsOf(context)) {
      _ticker.stop();
      _done = true;
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _time.dispose();
    super.dispose();
  }

  void _skip() {
    if (_time.value < _leave) _time.value = _leave;
  }

  @override
  Widget build(BuildContext context) {
    if (_done) return const SizedBox.shrink();
    const mark = BrandMark(size: 68);
    const name = Padding(padding: EdgeInsets.only(left: 14, right: 2), child: Wordmark(size: 46));
    return ExcludeSemantics(
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: _skip,
        child: AnimatedBuilder(
          animation: _time,
          builder: (context, _) => Opacity(
            opacity: 1 - _gone.value,
            child: Material(
              color: context.c.page,
              child: Center(
                child: Transform.scale(
                  scale: lerpDouble(1, 1.08, _gone.value),
                  child: CustomPaint(
                    foregroundPainter: _StrokePainter(_stroke.value, context.c.paints),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 34),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        Opacity(opacity: _picture.value, child: Transform.scale(scale: lerpDouble(0.7, 1, _picture.value), child: mark)),
                        ClipRect(child: Align(alignment: Alignment.centerRight, heightFactor: 1, widthFactor: _name.value, child: Opacity(opacity: _name.value, child: name))),
                      ]),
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

/// One stroke of paint under the logo, thick where the brush presses and thin where it lifts.
class _StrokePainter extends CustomPainter {
  _StrokePainter(this.drawn, this.paints);
  final double drawn;
  final List<Color> paints;

  @override
  void paint(Canvas canvas, Size size) {
    if (drawn == 0) return;
    final w = size.width, y = size.height - 12;
    final stroke = Path()
      ..moveTo(0, y + 3)
      ..cubicTo(w * 0.3, y - 9, w * 0.6, y + 5, w, y - 5)
      ..cubicTo(w * 0.62, y + 13, w * 0.3, y - 1, 0, y + 3)
      ..close();
    canvas
      ..clipRect(Rect.fromLTWH(-2, y - 20, (w + 4) * drawn, 40))
      ..drawPath(stroke, Paint()..shader = LinearGradient(colors: paints).createShader(Offset(0, y - 10) & Size(w, 20)));
  }

  @override
  bool shouldRepaint(_StrokePainter old) => old.drawn != drawn || old.paints != paints;
}
