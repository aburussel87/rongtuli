import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart' hide Block;
import 'package:material_ui/material_ui.dart';

import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../pages/missing_page.dart';
import 'policies.dart';
import 'policy.dart';

class LegalPage extends ConsumerWidget {
  const LegalPage(this.slug, {super.key});
  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final page = policies[slug];
    if (page == null) return const MissingPage();
    final c = context.c;
    final text = switch (page.priced) {
      final write? => Loaded(ref.watch(pricingProvider), loader: const Skeleton(Shape.text), retry: () => ref.invalidate(pricingProvider), builder: (Pricing p) => _Body(write(p))),
      null => _Body(page.body),
    };
    final article = Align(
      alignment: Alignment.topLeft,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 768),
        child: Stacked(gap: 0, [
          Text('TULIO POLICY', style: context.text(12, weight: 700, colour: c.primaryText, spacing: 0.1)),
          const SizedBox(height: 4),
          Semantics(header: true, child: Text(page.title, style: context.title(context.isWide ? 36 : 28))),
          const SizedBox(height: 8),
          Text(page.summary, style: context.text(16, colour: c.muted)),
          const SizedBox(height: 24),
          text,
          Container(
            margin: const EdgeInsets.only(top: 40),
            padding: const EdgeInsets.only(top: 16),
            decoration: BoxDecoration(border: Border(top: BorderSide(color: c.line))),
            child: Text('Draft policy. Highlighted items are still to be confirmed before launch. This is not legal advice.', style: context.text(12, colour: c.muted)),
          ),
        ]),
      ),
    );
    return PageBody.of(
      child: context.isLaptop
          ? Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [SizedBox(width: 240, child: _Policies(slug, across: false)), Expanded(child: article)])
          : Stacked(gap: 24, [_Policies(slug, across: true), article]),
    );
  }
}

/// All policies: a list beside the text, or one line that scrolls on narrow screens.
class _Policies extends StatelessWidget {
  const _Policies(this.open, {required this.across});
  final String open;
  final bool across;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final links = [
      for (final MapEntry(key: slug, value: page) in policies.entries)
        Builder(builder: (context) {
          final on = slug == open;
          if (on && across) WidgetsBinding.instance.addPostFrameCallback((_) => context.mounted ? Scrollable.of(context, axis: Axis.horizontal).position.ensureVisible(context.findRenderObject()!, alignment: 0.5) : null);
          return Tap(
            label: page.title,
            selected: on,
            radius: across ? 99 : 12,
            // In place of this one, so going back leaves the policies.
            onTap: on ? null : () => context.pushReplacement('/legal/$slug'),
            builder: (context, hover, _) => Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              decoration: BoxDecoration(color: on ? c.inkFill : (hover ? c.surface2 : null), borderRadius: BorderRadius.circular(across ? 99 : 12)),
              child: ExcludeSemantics(child: Text(page.title, style: context.text(14, weight: 600, colour: on ? Colors.white : (hover ? c.ink : c.muted)))),
            ),
            child: const SizedBox(),
          );
        }),
    ];
    return Stacked(gap: 8, [
      Text('POLICIES', style: context.text(12, weight: 700, colour: c.muted, spacing: 0.1)),
      if (across) SingleChildScrollView(scrollDirection: Axis.horizontal, child: Row(spacing: 4, children: links)) else Stacked(gap: 4, links),
    ]);
  }
}

class _Body extends StatelessWidget {
  const _Body(this.blocks);
  final List<Block> blocks;

  @override
  Widget build(BuildContext context) => Stacked([for (final block in blocks) _block(context, block)]);

  Widget _words(BuildContext context, String text) => Prose(text, size: 16, height: 1.65, colour: context.c.ink2);

  Widget _block(BuildContext context, Block block) => switch (block) {
        Words(:final text) => _words(context, text),
        Heading(:final text, :final anchor) => _heading(context, text, anchor),
        Points(:final items, :final numbered) => Stacked(gap: 8, [
            for (final (i, item) in items.indexed)
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(width: 26, child: Text(numbered ? '${i + 1}.' : '•', style: context.text(16, height: 1.65, colour: context.c.muted))),
                Expanded(child: _words(context, item)),
              ]),
          ]),
        Rows(:final head, :final rows) => _table(context, head, rows),
      };

  Widget _heading(BuildContext context, String text, String? anchor) {
    final title = Padding(padding: const EdgeInsets.only(top: 16), child: Semantics(header: true, child: Text(text, style: context.title(20))));
    return anchor == null ? title : Anchor(anchor, child: title);
  }

  /// A table, or a card for each row on narrow screens.
  Widget _table(BuildContext context, List<String> head, List<List<Object>> rows) {
    final c = context.c;
    Widget cell(Object value, {bool strong = false}) =>
        value is Cost ? PriceTag(value, show: money, unit: 'a day') : Text('$value', style: context.text(14, weight: strong ? 600 : 400, height: 1.5, colour: strong ? c.ink : c.ink2));
    if (!context.isWide) {
      return Stacked(gap: 12, [
        for (final row in rows)
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line)),
            child: Stacked(gap: 10, [
              cell(row.first, strong: true),
              for (var i = 1; i < row.length; i++) Stacked(gap: 0, [Text(head[i].toUpperCase(), style: context.text(10, weight: 700, colour: c.muted, spacing: 0.05)), cell(row[i])]),
            ]),
          ),
      ]);
    }
    TableRow line(List<Widget> cells) => TableRow(decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.line))), children: [for (final cell in cells) Padding(padding: const EdgeInsets.fromLTRB(0, 10, 16, 10), child: cell)]);
    return Table(children: [
      line([for (final h in head) Text(h, style: context.text(12, weight: 600, colour: c.muted))]),
      for (final row in rows) line([for (final (i, value) in row.indexed) cell(value, strong: i == 0)]),
    ]);
  }
}
