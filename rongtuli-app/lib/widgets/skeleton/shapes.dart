import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../ui/card.dart';
import '../ui/layout.dart';

/// What each kind of content looks like before it is there. The same names as on the website.
enum Shape { header, title, tabs, chips, rows, lines, cards, tiles, artists, posts, jobs, text, detail, art, picture, profile, form, question, upload, table, stats, panel, panels, basket, order, chats, bubbles, sheet, entry }

/// One grey block: as wide as there is room, unless it has a `width` or takes a `share` of it.
class Bone extends StatelessWidget {
  const Bone(this.height, {super.key, this.width, this.share, this.radius = 8});
  final double height;
  final double? width, share;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final block = Container(
      width: width,
      height: height,
      decoration: BoxDecoration(color: context.c.ink.withValues(alpha: context.c.dark ? 0.11 : 0.08), borderRadius: BorderRadius.circular(radius)),
    );
    if (share case final share?) return FractionallySizedBox(alignment: Alignment.centerLeft, widthFactor: share, child: block);
    return width == null ? block : Align(alignment: Alignment.centerLeft, widthFactor: 1, heightFactor: 1, child: block);
  }
}

/// A picture's place: `ratio` is its height for its width.
class _Picture extends StatelessWidget {
  const _Picture(this.ratio, {this.radius = 20, this.tallest = double.infinity});
  final double ratio, radius, tallest;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (_, box) => Bone(math.min(tallest, box.maxWidth * ratio), radius: radius));
}

class ShapeView extends StatelessWidget {
  const ShapeView(this.shape, {super.key});
  final Shape shape;

  static List<Widget> _times(int n, Widget Function(int) one) => [for (var i = 0; i < n; i++) one(i)];

  /// Lines of text, the last one shorter.
  static Widget _words(int lines) => Stacked(gap: 10, _times(lines, (i) => Bone(14, share: i == lines - 1 ? 0.6 : 1)));
  static const _two = Stacked(gap: 8, [Bone(16, share: 0.45), Bone(12, share: 0.65)]);
  static Widget _fields(int n) => Stacked(gap: 20, _times(n, (_) => const Stacked(gap: 8, [Bone(12, width: 96), Bone(44, radius: 16)])));
  static Widget _panel(int lines) => TulioCard(padding: const EdgeInsets.all(20), child: Stacked(gap: 20, [const Bone(24, width: 160), _words(lines)]));

  /// A photo or picture, two lines and maybe a label.
  static Widget _line(double size, {bool round = false, bool label = false}) => Row(spacing: 12, children: [
        Bone(size, width: size, radius: round ? 99 : 16),
        const Expanded(child: _two),
        if (label) const Bone(28, width: 72, radius: 99),
      ]);
  static Widget _card(Widget child, {double pad = 16}) => TulioCard(padding: EdgeInsets.all(pad), child: child);

  @override
  Widget build(BuildContext context) {
    final (wide, laptop) = (context.isWide, context.isLaptop);
    return switch (shape) {
      // The top of a page: layout/page_header.dart
      Shape.header => Container(
          margin: const EdgeInsets.only(bottom: 24),
          padding: const EdgeInsets.only(bottom: 20),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: context.c.line))),
          child: Row(spacing: 14, children: [
            Bone(wide ? 48 : 44, width: wide ? 48 : 44, radius: 16),
            const Expanded(child: Stacked(gap: 8, [Bone(24, width: 176), Bone(14, share: 0.7)])),
          ]),
        ),
      Shape.title => const Padding(padding: EdgeInsets.only(bottom: 20), child: Bone(28, width: 160)),
      Shape.tabs => Container(
          height: 44,
          margin: const EdgeInsets.only(bottom: 20),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: context.c.line))),
          child: Row(spacing: 24, children: _times(4, (_) => const Flexible(child: Bone(16, width: 80)))),
        ),
      Shape.chips => Padding(
          padding: const EdgeInsets.only(bottom: 24),
          child: Wrap(spacing: 8, runSpacing: 8, children: [for (final w in const [56.0, 96.0, 80.0, 80.0, 112.0, 112.0, 96.0]) Bone(36, width: w, radius: 99)]),
        ),
      Shape.rows => Stacked(gap: 12, _times(6, (_) => _card(_line(48, label: true)))),
      Shape.lines => Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Stacked(gap: 16, _times(3, (_) => _line(36, round: true)))),
      // The same number of columns as features/artworks/masonry.dart.
      Shape.cards => LayoutBuilder(builder: (context, box) {
          const ratios = [1.25, 1.0, 1.35, 0.8];
          final columns = (box.maxWidth / 250).round().clamp(2, 5);
          return Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: wide ? 20 : 12, children: _times(
              columns,
              (i) => Expanded(
                    child: Stacked(gap: wide ? 20 : 14, _times(3, (j) => Stacked(gap: 8, [_Picture(ratios[(i * 3 + j) % 4]), const Bone(14, share: 0.75), const Bone(12, share: 0.5)]))),
                  )));
        }),
      Shape.tiles => Grid(columns: laptop ? 3 : (wide ? 2 : 1), gap: 12, children: _times(6, (_) => _card(_line(56)))),
      Shape.artists => _card(Stacked([
          const Bone(16, width: 160),
          SizedBox(
            height: 74,
            child: ListView(
              scrollDirection: Axis.horizontal,
              physics: const NeverScrollableScrollPhysics(),
              children: _times(10, (_) => const Padding(padding: EdgeInsets.only(right: 12), child: SizedBox(width: 64, child: Column(spacing: 8, children: [Bone(52, width: 52, radius: 99), Bone(10, width: 48)])))),
            ),
          ),
        ])),
      Shape.posts => Stacked(
          gap: 20,
          _times(
              2,
              (_) => TulioCard(
                  clip: true,
                  child: Stacked(gap: 0, [
                    Padding(padding: const EdgeInsets.all(14), child: _line(36, round: true)),
                    const _Picture(0.75, radius: 0),
                    Padding(padding: const EdgeInsets.all(16), child: Stacked(gap: 12, [const Bone(24, width: 112), _words(2)])),
                  ])))),
      Shape.jobs => Stacked(_times(
          4,
          (_) => _card(pad: 20, Stacked([
                const Row(spacing: 12, children: [Expanded(child: Bone(20, share: 0.7)), Bone(28, width: 64, radius: 99)]),
                _words(2),
                const Bone(14, width: 192),
              ])))),
      Shape.text => Stacked(gap: 32, _times(3, (_) => Stacked([const Bone(24, width: 224), _words(4)]))),
      Shape.detail => Stacked(gap: 0, [
          const Bone(16, width: 96),
          const SizedBox(height: 20),
          const Row(spacing: 16, children: [Expanded(child: Stacked(gap: 10, [Bone(32, share: 0.8), Bone(14, width: 160)])), Bone(28, width: 88, radius: 99)]),
          const SizedBox(height: 28),
          TwoColumns(main: Stacked(gap: 24, [_panel(5), _panel(3)]), side: _panel(6)),
        ]),
      Shape.picture => _Picture(1.25, radius: 28, tallest: MediaQuery.sizeOf(context).height * 0.6),
      Shape.art => _art(laptop, MediaQuery.sizeOf(context).height),
      Shape.profile => Stacked(gap: 0, [
          // The banner fills the page's box from edge to edge, as in features/artists/artist_header.dart.
          Stack(clipBehavior: Clip.none, children: [
            Positioned(left: wide ? -24 : -16, right: wide ? -24 : -16, top: 0, child: Bone(wide ? 224 : 160, radius: 0)),
            Container(
              width: double.infinity,
              padding: EdgeInsets.only(top: wide ? 160 : 112),
              alignment: Alignment.centerLeft,
              child: Container(decoration: BoxDecoration(color: context.c.surface, shape: BoxShape.circle, border: Border.all(color: context.c.surface, width: 4)), child: const Bone(112, width: 112, radius: 99)),
            ),
          ]),
          const SizedBox(height: 16),
          const Stacked(gap: 10, [Bone(32, width: 224), Bone(14, width: 160)]),
          const SizedBox(height: 24),
          Row(spacing: 24, children: _times(4, (_) => const Flexible(child: Bone(20, width: 64)))),
          const SizedBox(height: 32),
          const ShapeView(Shape.cards),
        ]),
      Shape.form => Stacked(gap: 24, [_fields(4), const Bone(48, width: 176, radius: 99)]),
      // One question with two pictures to choose from.
      Shape.question => Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 704),
            child: Stacked(gap: 0, [
              const Center(child: Bone(28, width: 240, radius: 99)),
              const SizedBox(height: 64),
              const Center(child: FractionallySizedBox(widthFactor: 0.8, child: Bone(40))),
              const SizedBox(height: 24),
              const Center(child: FractionallySizedBox(widthFactor: 0.6, child: Bone(16))),
              const SizedBox(height: 24),
              Grid(columns: wide ? 2 : 1, gap: wide ? 24 : 16, children: _times(2, (_) => Bone(wide ? 300 : 112, radius: 28))),
            ]),
          ),
        ),
      Shape.upload => laptop
          ? Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [const Expanded(flex: 9, child: _Picture(1.25, radius: 28, tallest: 560)), Expanded(flex: 11, child: _fields(6))])
          : Stacked(gap: 32, [const _Picture(1.25, radius: 28, tallest: 560), _fields(4)]),
      Shape.table => _card(Stacked(
          gap: 28,
          _times(8, (_) => Row(spacing: 24, children: [const Expanded(flex: 2, child: Bone(16)), if (wide) ...const [Expanded(child: Bone(16)), Expanded(child: Bone(16))], const Bone(28, width: 80, radius: 99)])))),
      Shape.stats => Padding(
          padding: const EdgeInsets.only(bottom: 24),
          child: Grid(columns: laptop ? 4 : 2, gap: 12, children: _times(4, (_) => _card(pad: 20, const Stacked(gap: 12, [Bone(14, share: 0.75), Bone(32, share: 0.5)])))),
        ),
      Shape.panel => _panel(4),
      Shape.panels => Stacked(gap: 20, laptop
          ? _times(2, (_) => Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 20, children: [Expanded(child: _panel(5)), Expanded(child: _panel(4))]))
          : _times(3, (i) => _panel(i.isOdd ? 3 : 5))),
      Shape.basket => TwoColumns(main: const ShapeView(Shape.rows), side: _panel(5)),
      Shape.order => TwoColumns(main: _fields(5), side: _panel(5)),
      Shape.chats => Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: Stacked(gap: 20, _times(8, (_) => _line(48, round: true)))),
      Shape.bubbles => Stacked(gap: 16, [
          for (final (share, mine) in const [(0.5, false), (0.35, false), (0.4, true), (0.25, true), (0.6, false), (0.35, true), (0.4, false)])
            FractionallySizedBox(alignment: mine ? Alignment.centerRight : Alignment.centerLeft, widthFactor: share, child: const Bone(40, radius: 20)),
        ]),
      Shape.sheet => Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 448),
            child: const Stacked(gap: 24, [Bone(320, radius: 24), Center(child: Bone(32, width: 224)), Center(child: Bone(44, width: 160, radius: 99))]),
          ),
        ),
      Shape.entry => Stacked(gap: 20, [const Bone(6, width: 56), const Bone(36, share: 0.6), _words(2), ..._times(3, (_) => const Bone(48, radius: 16))]),
    };
  }

  static Widget _art(bool laptop, double screen) {
    final picture = _Picture(1.25, radius: 28, tallest: math.max(256, screen - 152));
    final about = Stacked(gap: 24, [
      const Stacked(gap: 12, [Bone(12, width: 160), Bone(40, share: 0.8)]),
      _line(44, round: true, label: true),
      const Bone(64, radius: 16),
      const Bone(36, width: 144),
      const Row(spacing: 8, children: [Expanded(child: Bone(44, radius: 99)), Expanded(child: Bone(44, radius: 99))]),
      _words(5),
    ]);
    return laptop ? Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [Expanded(flex: 11, child: picture), Expanded(flex: 10, child: about)]) : Stacked(gap: 32, [picture, about]);
  }
}
