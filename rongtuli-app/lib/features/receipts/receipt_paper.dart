import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/logo/logo.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

const _ink = Color(0xFF14121F), _soft = Color(0xFF6B6780);

/// The slip of paper. Always black on white, also in dark mode.
class ReceiptPaper extends StatelessWidget {
  const ReceiptPaper(this.r, {super.key});
  final Receipt r;

  @override
  Widget build(BuildContext context) {
    TextStyle style(double size, {int weight = 400, Color colour = _ink}) => context.text(size, weight: weight, colour: colour);
    Widget pair(String left, String right, TextStyle a, TextStyle b) => Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
          Text(left, style: a),
          Expanded(child: Text(right, textAlign: TextAlign.right, style: b)),
        ]);
    return PhysicalShape(
      clipper: const _Torn(),
      color: Colors.white,
      elevation: 6,
      shadowColor: _ink.withValues(alpha: 0.35),
      child: Container(
        decoration: const BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [0, 0.04], colors: [Color(0xFFE8E6EE), Colors.white])),
        padding: const EdgeInsets.fromLTRB(18, 24, 18, 32),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Row(mainAxisAlignment: MainAxisAlignment.center, spacing: 8, children: [BrandMark(size: 26), Wordmark(size: 16, colour: _ink)]),
          const SizedBox(height: 8),
          Semantics(header: true, child: Text(r.title, textAlign: TextAlign.center, style: style(16, weight: 800))),
          Text(r.number, textAlign: TextAlign.center, style: style(14)),
          Text(r.at, textAlign: TextAlign.center, style: style(12, colour: _soft)),
          if (r.test)
            Container(
              margin: const EdgeInsets.only(top: 12),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(color: const Color(0xFFFFF3D6), borderRadius: BorderRadius.circular(8)),
              child: Text('Test mode: no real money was moved.', textAlign: TextAlign.center, style: style(12, colour: const Color(0xFF7A5200))),
            ),
          const _Rule(),
          Stacked(gap: 4, [for (final p in r.people) pair(p.role, p.name, style(14, colour: _soft), style(14, weight: 600))]),
          const _Rule(),
          Stacked(gap: 8, [
            for (final l in r.lines)
              Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(l.text, style: style(14, weight: 700)),
                    if (l.note != null) Text(l.note!, style: style(12, colour: _soft)),
                  ]),
                ),
                if (l.amount != null) Text(l.amount!, style: style(14)),
              ]),
          ]),
          if (r.totals.isNotEmpty) ...[
            const _Rule(),
            Stacked(gap: 4, [for (final t in r.totals) pair(t.label, t.amount, style(t.strong ? 18 : 14, weight: t.strong ? 800 : 400), style(t.strong ? 18 : 14, weight: t.strong ? 800 : 400))]),
          ],
          const _Rule(),
          Text(r.status, textAlign: TextAlign.center, style: style(14, weight: 600)),
          const SizedBox(height: 12),
          Stacked(gap: 8, [
            for (final f in r.facts) Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(f.label, style: style(12, colour: _soft)), Text(f.value, style: style(12))]),
          ]),
          const SizedBox(height: 16),
          Text('Made ${r.madeAt}. Tulio doesn’t store receipts: each one is made new from the payment.', textAlign: TextAlign.center, style: style(11, colour: _soft)),
        ]),
      ),
    );
  }
}

class _Rule extends StatelessWidget {
  const _Rule();

  @override
  Widget build(BuildContext context) => const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: CustomPaint(size: Size(double.infinity, 1), painter: _Dashes()));
}

class _Dashes extends CustomPainter {
  const _Dashes();

  @override
  void paint(Canvas canvas, Size size) {
    final pen = Paint()..color = const Color(0xFFC9C5D6);
    for (var x = 0.0; x < size.width; x += 7) {
      canvas.drawRect(Rect.fromLTWH(x, 0, 4, 1), pen);
    }
  }

  @override
  bool shouldRepaint(_Dashes old) => false;
}

/// Torn off along the teeth of the printer.
class _Torn extends CustomClipper<Path> {
  const _Torn();

  @override
  Path getClip(Size size) {
    const tooth = 8.0;
    final count = (size.width / (tooth * 2)).round();
    final step = size.width / count;
    final path = Path()
      ..lineTo(size.width, 0)
      ..lineTo(size.width, size.height - tooth);
    for (var i = count; i > 0; i--) {
      path
        ..lineTo((i - 0.5) * step, size.height)
        ..lineTo((i - 1) * step, size.height - tooth);
    }
    return path..close();
  }

  @override
  bool shouldReclip(_Torn old) => false;
}
