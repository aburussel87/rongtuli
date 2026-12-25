import 'package:flutter/widgets.dart';

import '../../core/theme/theme.dart';

class Stars extends StatelessWidget {
  const Stars(this.rating, {super.key, this.size = 14});
  final num rating;
  final double size;

  @override
  Widget build(BuildContext context) => Semantics(
        label: '$rating out of 5 stars',
        excludeSemantics: true,
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          for (var i = 1; i <= 5; i++) Star(on: i <= rating.round(), size: size),
        ]),
      );
}

class Star extends StatelessWidget {
  const Star({super.key, required this.on, this.size = 14});
  final bool on;
  final double size;

  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _Star(on ? starGold : context.c.line));
}

class _Star extends CustomPainter {
  _Star(this.colour);
  final Color colour;

  static final _shape = Path()
    ..addPolygon(const [Offset(10, 1.5), Offset(12.6, 7), Offset(18.6, 7.6), Offset(14.1, 11.6), Offset(15.4, 17.5), Offset(10, 14.6), Offset(4.6, 17.5), Offset(5.9, 11.6), Offset(1.4, 7.6), Offset(7.4, 7)], true);

  @override
  void paint(Canvas canvas, Size size) => canvas
    ..scale(size.width / 20)
    ..drawPath(_shape, Paint()..color = colour);

  @override
  bool shouldRepaint(_Star old) => old.colour != colour;
}
