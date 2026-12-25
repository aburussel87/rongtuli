import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import 'button.dart';
import 'card.dart';

/// A page's main part with a narrower one beside it on laptops, or under it.
class TwoColumns extends StatelessWidget {
  const TwoColumns({super.key, required this.main, required this.side, this.sideWidth = 340, this.gap = 24, this.split});
  final Widget main, side;
  final double sideWidth, gap;

  /// Whether they are beside each other. Usually from laptops up.
  final bool? split;

  @override
  Widget build(BuildContext context) => split ?? context.isLaptop
      ? Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: gap, children: [Expanded(child: main), SizedBox(width: sideWidth, child: side)])
      : Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: gap, children: [main, side]);
}

/// Things under each other over the full width.
class Stacked extends StatelessWidget {
  const Stacked(this.children, {super.key, this.gap = 16});
  final List<Widget> children;
  final double gap;

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: gap, children: children);
}

/// Equal columns, as many as given, each row as tall as its tallest.
class Grid extends StatelessWidget {
  const Grid({super.key, required this.columns, required this.children, this.gap = 16});
  final int columns;
  final List<Widget> children;
  final double gap;

  @override
  Widget build(BuildContext context) => columns < 2
      ? Stacked(gap: gap, children)
      : Column(spacing: gap, children: [
          for (var i = 0; i < children.length; i += columns)
            IntrinsicHeight(
              child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: gap, children: [for (var j = i; j < i + columns; j++) Expanded(child: j < children.length ? children[j] : const SizedBox())]),
            ),
        ]);
}

/// A card with a title.
class Panel extends StatelessWidget {
  const Panel({super.key, this.title, required this.children, this.small = false, this.gap = 16});
  final String? title;
  final List<Widget> children;

  /// A small title, for what is only looked at.
  final bool small;
  final double gap;

  @override
  Widget build(BuildContext context) => TulioCard(
        padding: const EdgeInsets.all(20),
        child: Stacked(gap: gap, [
          if (title != null) Semantics(header: true, child: Text(title!, style: small ? context.text(14, weight: 700) : context.title(20))),
          ...children,
        ]),
      );
}

/// A name on the left, what it is on the right.
class Fact extends StatelessWidget {
  const Fact(this.label, this.value, {super.key, this.child, this.colour, this.total = false});
  final String label;
  final String? value;

  /// Instead of `value`.
  final Widget? child;
  final Color? colour;

  /// The last line of a sum.
  final bool total;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final size = total ? 16.0 : 14.0;
    final row = Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
      Text(label, style: context.text(size, weight: total ? 700 : 400, colour: colour ?? (total ? c.ink : c.muted))),
      Expanded(child: Align(alignment: Alignment.topRight, child: child ?? Text(value ?? '—', textAlign: TextAlign.right, style: context.text(size, weight: total ? 800 : 600, colour: colour)))),
    ]);
    return total ? Container(padding: const EdgeInsets.only(top: 8), decoration: BoxDecoration(border: Border(top: BorderSide(color: c.line))), child: row) : row;
  }
}

/// One figure in a card.
class Stat extends StatelessWidget {
  const Stat(this.label, this.value, {super.key});
  final String label, value;

  @override
  Widget build(BuildContext context) => TulioCard(
        padding: const EdgeInsets.all(20),
        child: Stacked(gap: 4, [
          Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(13, colour: context.c.muted)),
          FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: Text(value, style: context.title(context.isWide ? 30 : 24, weight: 800))),
        ]),
      );
}

/// Back to the list a page belongs to.
class BackLink extends StatelessWidget {
  const BackLink(this.label, {super.key, required this.to});
  final String label, to;

  @override
  Widget build(BuildContext context) => Align(alignment: Alignment.centerLeft, child: Padding(padding: const EdgeInsets.only(bottom: 16), child: TextLink('← $label', onTap: () => context.back(to))));
}

/// The name of one thing, with a line under it and its state beside it.
class TitleRow extends StatelessWidget {
  const TitleRow({super.key, required this.title, this.under, this.state});
  final String title;
  final Widget? under, state;

  @override
  Widget build(BuildContext context) => Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
        Expanded(child: Stacked(gap: 4, [Semantics(header: true, child: Text(title, style: context.title(context.isWide ? 30 : 24))), if (under != null) Align(alignment: Alignment.centerLeft, child: under)])),
        ?state,
      ]);
}
