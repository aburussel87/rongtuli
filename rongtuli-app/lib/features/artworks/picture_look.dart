import '../../core/data/json.dart';

enum Mark {
  none('NONE', 'None', 'The picture alone.'),
  signature('SIGNATURE', 'Signature', 'Your username and tulio.bd, small, in a corner. Can be cropped off.'),
  centre('CENTRE', 'Name across', 'Your username, large and faint, across the middle. Hard to remove.'),
  tiled('TILED', 'All over', '“tulio · preview”, repeated. The strongest protection, and the most visible.');

  const Mark(this.key, this.label, this.hint);
  final String key, label, hint;
}

const markCorners = {'TOP_LEFT': 'Top left', 'TOP_RIGHT': 'Top right', 'BOTTOM_LEFT': 'Bottom left', 'BOTTOM_RIGHT': 'Bottom right'};
const markStrengths = {50: 'Light', 100: 'Normal', 160: 'Strong'};

/// How visitors see an artwork's pictures: their size, compression and watermark.
class PictureLook {
  const PictureLook({required this.size, required this.quality, required this.mark, this.strength = 100, this.corner = 'BOTTOM_RIGHT', this.asIs = false});

  PictureLook.fromJson(Json j)
      : size = j['displaySize'] as int,
        quality = j['displayQuality'] as int,
        mark = Mark.values.firstWhere((m) => m.key == j['watermark']),
        strength = j['markStrength'] as int,
        corner = j['markCorner'] as String,
        asIs = j['displayAsIs'] as bool? ?? false;

  // The same limits as in the API.
  static const minSize = 600, maxSize = 2000, minQuality = 40, maxQuality = 95;

  static const presets = [
    (name: 'Showcase', note: 'Large and sharp, small signature', look: PictureLook(size: 2000, quality: 90, mark: Mark.signature)),
    (name: 'Balanced', note: 'Good for most art, small signature', look: usual),
    (name: 'Protected', note: 'Smaller, your name across it', look: PictureLook(size: 1200, quality: 74, mark: Mark.centre)),
    (name: 'Maximum', note: 'Small, marked all over', look: PictureLook(size: 800, quality: 60, mark: Mark.tiled)),
  ];
  static const usual = PictureLook(size: 1600, quality: 84, mark: Mark.signature);

  final int size, quality, strength;
  final Mark mark;
  final String corner;

  /// Already compressed by the artist: shown as it is, and the rest doesn't count.
  final bool asIs;

  bool get validSize => size >= minSize && size <= maxSize;

  /// The preset with the same settings. Null: set by hand.
  int? get preset {
    final at = presets.indexWhere((p) => p.look.sameSettings(this));
    return at < 0 ? null : at;
  }

  bool sameSettings(PictureLook o) => (size, quality, mark, strength, corner) == (o.size, o.quality, o.mark, o.strength, o.corner);

  PictureLook copyWith({int? size, int? quality, Mark? mark, int? strength, String? corner, bool? asIs}) =>
      PictureLook(size: size ?? this.size, quality: quality ?? this.quality, mark: mark ?? this.mark, strength: strength ?? this.strength, corner: corner ?? this.corner, asIs: asIs ?? this.asIs);

  Json toJson() => {'displaySize': size, 'displayQuality': quality, 'watermark': mark.key, 'markStrength': strength, 'markCorner': corner, 'displayAsIs': asIs};

  @override
  bool operator ==(Object other) => other is PictureLook && sameSettings(other) && other.asIs == asIs;
  @override
  int get hashCode => Object.hash(size, quality, mark, strength, corner, asIs);
}
