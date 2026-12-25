import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';

/// Paint sliding under a surface that has no picture of its own.
class PaintPan extends StatefulWidget {
  const PaintPan({super.key, this.child, this.shape = BoxShape.rectangle, this.radius, this.shadow, this.round = const Duration(seconds: 22)});

  final Widget? child;
  final BoxShape shape;
  final BorderRadius? radius;
  final List<BoxShadow>? shadow;
  final Duration round;

  @override
  State<PaintPan> createState() => _PaintPanState();
}

class _PaintPanState extends State<PaintPan> with SingleTickerProviderStateMixin {
  late final _turn = AnimationController(vsync: this, duration: widget.round)..repeat();

  @override
  void dispose() {
    _turn.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colours = context.c.pan;
    return RepaintBoundary(
      child: AnimatedBuilder(
        animation: _turn,
        child: widget.child,
        builder: (context, child) => DecoratedBox(
          decoration: BoxDecoration(
            shape: widget.shape,
            borderRadius: widget.radius,
            boxShadow: widget.shadow,
            // The first and last colour are the same, so sliding by one whole width starts over unseen.
            gradient: LinearGradient(colors: colours, begin: Alignment(-1 - 6.4 * _turn.value, 0), end: Alignment(5.4 - 6.4 * _turn.value, 0), tileMode: TileMode.repeated),
          ),
          child: child,
        ),
      ),
    );
  }
}
