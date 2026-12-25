import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Lets what comes below it in a column cover its last few pixels: CSS's negative bottom margin.
class Overlap extends SingleChildRenderObjectWidget {
  const Overlap({super.key, required this.by, required Widget super.child});
  final double by;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderOverlap(by);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) => (renderObject as _RenderOverlap).by = by;
}

class _RenderOverlap extends RenderProxyBox {
  _RenderOverlap(this._by);
  double _by;
  set by(double value) {
    if (value == _by) return;
    _by = value;
    markNeedsLayout();
  }

  Size _less(Size s) => Size(s.width, s.height > _by ? s.height - _by : 0);

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.constrain(_less(child!.getDryLayout(constraints)));

  @override
  void performLayout() {
    child!.layout(constraints, parentUsesSize: true);
    size = constraints.constrain(_less(child!.size));
  }
}
