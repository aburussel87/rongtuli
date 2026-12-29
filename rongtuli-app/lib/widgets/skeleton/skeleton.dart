import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'shapes.dart';

export 'shapes.dart' show Shape;

/// What a page or a list looks like while it loads: grey shapes where its content will be, the same as
/// components/skeleton on the website.
///   shapes.dart  the shapes
/// Whole pages: layout/page_skeleton.dart chooses the shapes by the address.
class Skeleton extends StatelessWidget {
  const Skeleton(this.shape, {super.key, this.label = 'Loading'}) : shapes = null;
  const Skeleton.of(List<Shape> this.shapes, {super.key, this.label = 'Loading'}) : shape = null;
  final Shape? shape;
  final List<Shape>? shapes;
  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
        label: label,
        child: ExcludeSemantics(
          // After a moment, so a quick load doesn't flash one.
          child: TweenAnimationBuilder(
            tween: Tween<double>(begin: 0, end: 1),
            duration: const Duration(milliseconds: 400),
            curve: const Interval(0.35, 1),
            builder: (_, v, child) => Opacity(opacity: v, child: child),
            child: _Light(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [for (final s in shapes ?? [shape!]) ShapeView(s)])),
          ),
        ),
      );
}

/// A skeleton where the height is given: what doesn't fit is cut off.
class FilledSkeleton extends StatelessWidget {
  const FilledSkeleton(this.shape, {super.key, this.label = 'Loading', this.padding = EdgeInsets.zero});
  final Shape shape;
  final String label;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(physics: const NeverScrollableScrollPhysics(), padding: padding, child: Skeleton(shape, label: label));
}

/// A band of light that passes over all of it at once.
class _Light extends StatefulWidget {
  const _Light({required this.child});
  final Widget child;

  @override
  State<_Light> createState() => _LightState();
}

class _LightState extends State<_Light> with SingleTickerProviderStateMixin {
  late final _pass = AnimationController(vsync: this, duration: const Duration(milliseconds: 1700));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _pass.stop() : _pass.repeat();
  }

  @override
  void dispose() {
    _pass.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final light = context.c.surface;
    return RepaintBoundary(
      child: ClipRect(
        child: Stack(children: [
          widget.child,
          Positioned.fill(
            child: IgnorePointer(
              child: SlideTransition(
                position: Tween(begin: const Offset(-1, 0), end: const Offset(1, 0)).animate(CurvedAnimation(parent: _pass, curve: Curves.easeInOut)),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: const Alignment(-1, -0.2),
                      end: const Alignment(1, 0.2),
                      stops: const [0.3, 0.5, 0.7],
                      colors: [light.withValues(alpha: 0), light.withValues(alpha: 0.62), light.withValues(alpha: 0)],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}
