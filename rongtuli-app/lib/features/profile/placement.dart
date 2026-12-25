import 'dart:math' as math;

/// How a photo sits in its frame. `x` and `y` move its centre, in frame widths, so they don't depend on the
/// screen. `turns`: quarter turns clockwise.
class Placement {
  const Placement({this.zoom = 1, this.x = 0, this.y = 0, this.turns = 0});
  final double zoom, x, y;
  final int turns;

  static const maxZoom = 4.0;

  /// The photo's drawn size before turning, in frame widths. Zoom 1 just covers the frame (`aspect`: its
  /// width for its height).
  (double width, double height) drawn(double width, double height, double aspect) {
    final (w, h) = turns.isOdd ? (height, width) : (width, height);
    final scale = math.max(1 / w, 1 / aspect / h) * zoom;
    return (width * scale, height * scale);
  }

  /// Keeps the frame fully covered: no empty edges, whatever is dragged, zoomed or turned.
  Placement within(double width, double height, double aspect) {
    final near = Placement(zoom: zoom.clamp(1, maxZoom), x: x, y: y, turns: turns);
    final (w, h) = near.drawn(width, height, aspect);
    final (spanX, spanY) = turns.isOdd ? (h, w) : (w, h);
    final (mostX, mostY) = (math.max(0.0, (spanX - 1) / 2), math.max(0.0, (spanY - 1 / aspect) / 2));
    return Placement(zoom: near.zoom, x: x.clamp(-mostX, mostX), y: y.clamp(-mostY, mostY), turns: turns);
  }

  Placement moved(double dx, double dy, [double by = 1]) => Placement(zoom: zoom * by, x: x + dx, y: y + dy, turns: turns);
  Placement zoomed(double to) => Placement(zoom: to, x: x, y: y, turns: turns);
  Placement turned() => Placement(zoom: zoom, x: -y, y: x, turns: (turns + 1) % 4);
}
