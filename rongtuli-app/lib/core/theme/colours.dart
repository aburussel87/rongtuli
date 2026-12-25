import 'package:material_ui/material_ui.dart';

import 'colour.dart';
import 'look.dart';

/// Always dark, in both looks: the welcome banner and text on white labels.
const night = Color(0xFF13111F);
const heartRed = Color(0xFFE5426B);
const starGold = Color(0xFFE2A314);
const badgeRed = Color(0xFFD0361A);

/// Every colour of the website's globals.css, worked out from a look.
@immutable
class TulioColours extends ThemeExtension<TulioColours> {
  const TulioColours._({
    required this.dark,
    required this.main,
    required this.paints,
    required this.deep2,
    required this.deep3,
    required this.sections,
    required this.page,
    required this.surface,
    required this.raised,
    required this.surface2,
    required this.line,
    required this.ink,
    required this.ink2,
    required this.muted,
    required this.inkFill,
    required this.primarySoft,
    required this.primaryText,
    required this.good,
    required this.goodSoft,
    required this.goodText,
    required this.warnSoft,
    required this.warnText,
    required this.bad,
    required this.badSoft,
    required this.badText,
  });

  factory TulioColours.of(Look look) {
    final custom = look.mode == LookMode.custom;
    final p = look.palette;
    if (!look.dark) {
      final base = custom ? p : palettes['Tulio']!;
      final main = custom ? readable(p.main) : base.main;
      return TulioColours._(
        dark: false,
        main: main,
        paints: base.paints,
        deep2: custom ? readable(p.paints[1]) : const Color(0xFFA92BD0),
        deep3: custom ? readable(p.paints[2]) : const Color(0xFFD92C68),
        sections: custom ? p.sections.map((s, c) => MapEntry(s, readable(c))) : base.sections,
        page: const Color(0xFFF6F5FB),
        surface: Colors.white,
        raised: const Color(0xFFF6F5FB),
        surface2: const Color(0xFFF1EFF9),
        line: const Color(0xFFE6E3F1),
        ink: night,
        ink2: const Color(0xFF37334D),
        muted: const Color(0xFF676380),
        inkFill: night,
        primarySoft: mix(main, Colors.white, 0.13),
        primaryText: main,
        good: const Color(0xFF1F7A49),
        goodSoft: const Color(0xFFE1F3E8),
        goodText: const Color(0xFF1F7A49),
        warnSoft: const Color(0xFFFDF1CF),
        warnText: const Color(0xFF8A5A00),
        bad: const Color(0xFFB4233A),
        badSoft: const Color(0xFFFDE4E8),
        badText: const Color(0xFFB4233A),
      );
    }
    final main = custom ? readable(p.main) : const Color(0xFF6B57FF);
    const surface = Color(0xFF12121A);
    return TulioColours._(
      dark: true,
      main: main,
      paints: custom ? p.paints : const [Color(0xFF6B57FF), Color(0xFFC04BF0), Color(0xFFF2609C), Color(0xFFFF7A45), Color(0xFFFFCF55)],
      deep2: custom ? readable(p.paints[1]) : const Color(0xFFA92BD0),
      deep3: custom ? readable(p.paints[2]) : const Color(0xFFD92C68),
      sections: custom ? p.sections.map((s, c) => MapEntry(s, readable(c))) : {...palettes['Tulio']!.sections, Section.feed: main},
      page: const Color(0xFF08080D),
      surface: surface,
      raised: const Color(0xFF1A1A25),
      surface2: const Color(0xFF22222F),
      line: const Color(0xFF2A2A39),
      ink: const Color(0xFFF5F4FA),
      ink2: const Color(0xFFCDCBDB),
      muted: const Color(0xFF9D9AB0),
      inkFill: mixPaint(main, surface, 0.8),
      primarySoft: mixPaint(main, surface, 0.26),
      primaryText: mixPaint(main, Colors.white, 0.5),
      good: const Color(0xFF1F7A49),
      goodSoft: const Color(0xFF103124),
      goodText: const Color(0xFF6FE0A4),
      warnSoft: const Color(0xFF362A0D),
      warnText: const Color(0xFFF7CF6B),
      bad: const Color(0xFFB4233A),
      badSoft: const Color(0xFF3E1A27),
      badText: const Color(0xFFFF9AAE),
    );
  }

  final bool dark;

  /// Everything violet follows this one.
  final Color main;
  final List<Color> paints;

  /// Paints 2 and 3, dark enough for white text.
  final Color deep2, deep3;
  final Map<Section, Color> sections;

  /// The nearer a surface, the lighter it is: page, surface, raised (cards inside a page's box), surface2.
  final Color page, surface, raised, surface2, line;
  final Color ink, ink2, muted;

  /// Under white text.
  final Color inkFill;
  final Color primarySoft, primaryText;
  final Color good, goodSoft, goodText, warnSoft, warnText, bad, badSoft, badText;

  /// A section's colour as text: lighter in the dark.
  Color tint(Color paint) => dark ? mixPaint(paint, Colors.white, 0.45) : paint;

  /// Paint sliding under a surface that has no picture of its own.
  List<Color> get pan => [paints[0], paints[1], paints[2], paints[3], paints[4], paints[2], paints[0]];

  List<BoxShadow> get softShadow => dark
      ? const [BoxShadow(color: Color(0xE6000000), blurRadius: 56, spreadRadius: -28, offset: Offset(0, 28))]
      : const [
          BoxShadow(color: Color(0x3813111F), blurRadius: 32, spreadRadius: -18, offset: Offset(0, 12)),
          BoxShadow(color: Color(0x0F13111F), blurRadius: 3, offset: Offset(0, 1)),
        ];

  List<BoxShadow> popShadow([Color? paint]) => [
        BoxShadow(color: (paint ?? main).withValues(alpha: dark ? 0.6 : 0.5), blurRadius: dark ? 34 : 38, spreadRadius: dark ? -8 : -14, offset: Offset(0, dark ? 10 : 18)),
      ];

  @override
  TulioColours copyWith() => this;

  @override
  TulioColours lerp(TulioColours? other, double t) => t < 0.5 ? this : other ?? this;
}
