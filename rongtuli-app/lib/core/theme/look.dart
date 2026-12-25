import 'dart:convert';
import 'dart:ui';

import '../data/json.dart';
import 'colour.dart';

/// Each section of the navbar has its own colour.
enum Section {
  feed('Feed', 0xFF4A3AFF),
  explore('Explore', 0xFFD0361A),
  following('Following', 0xFFC2267A),
  saved('Saved', 0xFF9A5B00),
  cart('Cart', 0xFF0B7A70),
  orders('Orders', 0xFF1265CF),
  commissions('Commissions', 0xFF8A2FC4),
  messages('Messages', 0xFFD0304F),
  studio('Studio', 0xFF514A85),
  jobs('Jobs', 0xFF25743C);

  const Section(this.label, this._paint);
  final String label;
  final int _paint;
  Color get paint => Color(_paint);
}

enum LookFont {
  jakarta('Jakarta', 'PlusJakartaSans'),
  inter('Inter', 'Inter'),
  outfit('Outfit', 'Outfit'),
  grotesk('Grotesk', 'SchibstedGrotesk');

  const LookFont(this.label, this.family);
  final String label, family;
}

enum LookMode { light, dark, custom }

class Palette {
  const Palette({required this.main, required this.paints, required this.sections});

  /// A palette from one main colour and five paints: the sections take turns with them.
  factory Palette.of(int main, List<int> paints) {
    final all = [Color(main), for (final p in paints) Color(p)];
    return Palette(main: all.first, paints: all.sublist(1), sections: {for (final s in Section.values) s: readable(all[s.index % 6])});
  }

  final Color main;
  final List<Color> paints;
  final Map<Section, Color> sections;
}

final palettes = <String, Palette>{
  'Tulio': Palette(
    main: const Color(0xFF4A3AFF),
    paints: const [Color(0xFF4A3AFF), Color(0xFFB13BE0), Color(0xFFE5578F), Color(0xFFEF6A3A), Color(0xFFF6C445)],
    sections: {for (final s in Section.values) s: s.paint},
  ),
  'Ocean': Palette.of(0xFF0B6BCB, [0xFF0B4FB3, 0xFF0B8FD6, 0xFF12B5B0, 0xFF4FD1A5, 0xFFC8F08F]),
  'Sunset': Palette.of(0xFFC9341F, [0xFF7A1F6B, 0xFFC42A63, 0xFFEE5A36, 0xFFF99A3C, 0xFFFFD166]),
  'Forest': Palette.of(0xFF1F7A4D, [0xFF14532D, 0xFF1F8A5B, 0xFF6FAE3D, 0xFFC9B13A, 0xFFE58A3A]),
  'Candy': Palette.of(0xFFC0268F, [0xFF7C3AED, 0xFFC0268F, 0xFFF472B6, 0xFFFB7185, 0xFF5EC8F2]),
  'Ink': Palette.of(0xFF3B3752, [0xFF1D1B2C, 0xFF3B3752, 0xFF6B6685, 0xFFA5A0BD, 0xFFDCD8EA]),
};

/// The look a member picked in Settings, kept on this device, as on the website.
class Look {
  const Look({this.mode = LookMode.light, this.baseDark = false, this.font = LookFont.jakarta, required this.palette});

  factory Look.standard() => Look(palette: palettes['Tulio']!);

  /// Whatever is in storage, a whole look comes out.
  factory Look.parse(String? raw) {
    final standard = Look.standard();
    try {
      final j = jsonDecode(raw ?? '') as Json;
      Color colour(Object? v, Color or) => isHex(v) ? fromHex(v! as String) : or;
      final paints = j['paints'] as List? ?? const [];
      final sections = j['sections'] as Json? ?? const {};
      final d = standard.palette;
      return Look(
        mode: LookMode.values.asNameMap()[j['mode']] ?? LookMode.light,
        baseDark: j['base'] == 'dark',
        font: LookFont.values.asNameMap()[j['font']] ?? LookFont.jakarta,
        palette: Palette(
          main: colour(j['main'], d.main),
          paints: [for (final (i, p) in d.paints.indexed) colour(paints.elementAtOrNull(i), p)],
          sections: {for (final s in Section.values) s: colour(sections[s.name], d.sections[s]!)},
        ),
      );
    } catch (_) {
      return standard;
    }
  }

  final LookMode mode;

  /// Whether a custom look builds on the dark one.
  final bool baseDark;
  final LookFont font;
  final Palette palette;

  bool get dark => mode == LookMode.custom ? baseDark : mode == LookMode.dark;

  Look copyWith({LookMode? mode, bool? baseDark, LookFont? font, Palette? palette}) =>
      Look(mode: mode ?? this.mode, baseDark: baseDark ?? this.baseDark, font: font ?? this.font, palette: palette ?? this.palette);

  String encode() => jsonEncode({
        'mode': mode.name,
        'base': baseDark ? 'dark' : 'light',
        'font': font.name,
        'main': toHex(palette.main),
        'paints': [for (final p in palette.paints) toHex(p)],
        'sections': {for (final MapEntry(:key, :value) in palette.sections.entries) key.name: toHex(value)},
      });
}
