import 'package:material_ui/material_ui.dart';

import '../../core/pricing.dart';
import '../../core/theme/theme.dart';

/// What something costs. While it is lower than usual, or free, the usual price is crossed out in red
/// before it. `show` turns the number into text, such as `money`.
class PriceTag extends StatelessWidget {
  const PriceTag(this.cost, {super.key, required this.show, this.unit, this.size = 14, this.weight = 600});
  final Cost cost;
  final String Function(int) show;
  final String? unit;
  final double size;
  final int weight;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final Cost(:now, :was) = cost;
    Widget price(int n, Color colour, int weight, {bool unit = true}) => Text.rich(
          TextSpan(children: [
            TextSpan(text: show(n)),
            if (unit && this.unit != null) TextSpan(text: ' ${this.unit}', style: context.text(size * 0.7, weight: 600, colour: c.muted)),
          ]),
          style: context.text(size, weight: weight, colour: colour),
        );
    final current = now > 0 ? price(now, c.ink, weight) : Text('Free', style: context.text(size, weight: weight, colour: was > 0 ? c.goodText : c.ink));
    if (was == 0) return current;
    return Wrap(spacing: 10, crossAxisAlignment: WrapCrossAlignment.center, children: [
      Semantics(
        label: 'Usually ${show(was)}',
        excludeSemantics: true,
        // Drawn, not a text decoration: that would sit lower under the smaller unit. The unit follows the
        // price that counts.
        child: CustomPaint(foregroundPainter: const _Crossed(), child: price(was, c.muted, 600, unit: now == 0)),
      ),
      current,
    ]);
  }
}

class _Crossed extends CustomPainter {
  const _Crossed();

  @override
  void paint(Canvas canvas, Size size) => canvas.drawLine(
      Offset(-2, size.height / 2),
      Offset(size.width + 2, size.height / 2),
      Paint()
        ..color = const Color(0xFFDC2626)
        ..strokeWidth = 2
        ..strokeCap = StrokeCap.round);

  @override
  bool shouldRepaint(_Crossed old) => false;
}
