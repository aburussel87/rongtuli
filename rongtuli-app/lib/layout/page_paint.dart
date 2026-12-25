import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/theme/theme.dart';
import 'nav_links.dart';

/// The paint of the section a page belongs to.
abstract final class PagePaint {
  static Color of(BuildContext context) => context.c.sections[sectionOf(GoRouterState.of(context).uri.path)?.section] ?? context.c.main;
}

/// A page's box: the surface with a wash of its section's paint at the top.
class PageBoxDecoration extends Decoration {
  const PageBoxDecoration(this.colours, this.paint, {required this.rounded});
  final TulioColours colours;
  final Color paint;
  final bool rounded;

  @override
  BoxPainter createBoxPainter([VoidCallback? onChanged]) => _BoxPainter(this);

  @override
  bool operator ==(Object other) => other is PageBoxDecoration && other.colours == colours && other.paint == paint && other.rounded == rounded;

  @override
  int get hashCode => Object.hash(colours, paint, rounded);
}

class _BoxPainter extends BoxPainter {
  _BoxPainter(this.look);
  final PageBoxDecoration look;

  static const _wash = 176.0;

  @override
  void paint(Canvas canvas, Offset offset, ImageConfiguration configuration) {
    final c = look.colours;
    final box = offset & configuration.size!;
    final shape = RRect.fromRectAndRadius(box, Radius.circular(look.rounded ? cardRadius : 0));
    if (look.rounded) {
      for (final shadow in c.softShadow) {
        canvas.drawRRect(shape.shift(shadow.offset).inflate(shadow.spreadRadius), shadow.toPaint());
      }
    }
    final top = Rect.fromLTWH(box.left, box.top, box.width, _wash);
    canvas
      ..drawRRect(shape, Paint()..color = c.surface)
      ..save()
      ..clipRRect(shape)
      ..drawRect(
          top,
          Paint()
            ..shader = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [look.paint.withValues(alpha: c.dark ? 0.26 : 0.09), look.paint.withValues(alpha: 0)]).createShader(top))
      ..restore();
    if (look.rounded) {
      canvas.drawRRect(
          shape.deflate(0.5),
          Paint()
            ..style = PaintingStyle.stroke
            ..color = c.line);
    }
  }
}
