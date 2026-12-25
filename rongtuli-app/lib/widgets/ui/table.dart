import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'card.dart';
import 'layout.dart';
import 'pill.dart';
import 'tap.dart';

/// One line of a [Ledger]: what it is, a few facts in the order of the table's heads, and its state.
class LedgerLine {
  const LedgerLine({required this.title, this.under, required this.facts, required this.state, this.onTap});
  final String title;
  final String? under;
  final List<String> facts;
  final Pill state;
  final VoidCallback? onTap;
}

/// A table where there is room, cards under each other where there isn't.
class Ledger extends StatelessWidget {
  const Ledger({super.key, required this.heads, required this.lines, this.bold = 2, this.boxed = true});

  /// The names of the first column, the facts and the state.
  final List<String> heads;
  final List<LedgerLine> lines;

  /// Which fact is the money.
  final int bold;

  /// In a card of its own.
  final bool boxed;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, box) {
        if (box.maxWidth < 640) return Stacked(gap: 12, [for (final l in lines) _card(context, l)]);
        final table = _table(context);
        return boxed ? TulioCard(padding: const EdgeInsets.all(16), child: table) : table;
      });

  Widget _title(BuildContext context, LedgerLine l, double size) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(l.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.text(size, weight: size > 14 ? 700 : 600)),
        if (l.under != null) Text(l.under!, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: context.c.muted)),
      ]);

  Widget _card(BuildContext context, LedgerLine l) {
    final c = context.c;
    return Tap(
      label: l.title,
      radius: 16,
      onTap: l.onTap,
      child: TulioCard(
        radius: 16,
        padding: const EdgeInsets.all(16),
        child: Stacked(gap: 10, [
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [Expanded(child: _title(context, l, 16)), l.state]),
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
            for (final (i, fact) in l.facts.indexed)
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(heads[i + 1].toUpperCase(), style: context.text(10, weight: 700, colour: c.muted, spacing: 0.05)),
                  Text(fact, style: context.text(14, weight: i == bold ? 600 : 400)),
                ]),
              ),
          ]),
        ]),
      ),
    );
  }

  Widget _table(BuildContext context) {
    final c = context.c;
    Widget row(List<Widget> cells) => Row(spacing: 16, children: [
          Expanded(flex: 5, child: cells.first),
          for (final cell in cells.sublist(1, cells.length - 1)) Expanded(flex: 3, child: cell),
          SizedBox(width: 104, child: Align(alignment: Alignment.centerLeft, child: cells.last)),
        ]);
    return Stacked(gap: 0, [
      Padding(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8), child: row([for (final h in heads) Text(h, style: context.text(12, weight: 600, colour: c.muted))])),
      for (final l in lines)
        Tap(
          label: l.title,
          onTap: l.onTap,
          builder: (context, hover, _) => Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: hover ? c.surface2.withValues(alpha: 0.5) : null, border: Border(top: BorderSide(color: c.line))),
            child: row([_title(context, l, 14), for (final (i, fact) in l.facts.indexed) Text(fact, style: context.text(14, weight: i == bold ? 600 : 400)), l.state]),
          ),
          child: const SizedBox(),
        ),
    ]);
  }
}
