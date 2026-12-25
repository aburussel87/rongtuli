import 'dart:math' as math;
import 'dart:ui';

/// CSS `color-mix(in srgb, a share, b)`.
Color mix(Color a, Color b, double share) => Color.lerp(b, a, share)!;

double _toLinear(double c) => c <= 0.04045 ? c / 12.92 : math.pow((c + 0.055) / 1.055, 2.4).toDouble();
double _toGamma(double c) => c <= 0.0031308 ? c * 12.92 : 1.055 * math.pow(c, 1 / 2.4) - 0.055;
double _cbrt(double x) => x < 0 ? -math.pow(-x, 1 / 3).toDouble() : math.pow(x, 1 / 3).toDouble();

(double, double, double) _oklab(Color c) {
  final r = _toLinear(c.r), g = _toLinear(c.g), b = _toLinear(c.b);
  final l = _cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  final m = _cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  final s = _cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return (
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  );
}

/// CSS `color-mix(in oklab, a share, b)`: blends the way paint looks, without grey in the middle.
Color mixPaint(Color a, Color b, double share) {
  final (l1, a1, b1) = _oklab(a);
  final (l2, a2, b2) = _oklab(b);
  double at(double x, double y) => x * share + y * (1 - share);
  final (l, u, v) = (at(l1, l2), at(a1, a2), at(b1, b2));
  double cube(double x) => x * x * x;
  final lm = cube(l + 0.3963377774 * u + 0.2158037573 * v);
  final mm = cube(l - 0.1055613458 * u - 0.0638541728 * v);
  final sm = cube(l - 0.0894841775 * u - 1.2914855480 * v);
  double channel(double x) => _toGamma(x.clamp(0, 1)).clamp(0, 1);
  return Color.from(
    alpha: a.a * share + b.a * (1 - share),
    red: channel(4.0767416621 * lm - 3.3077115913 * mm + 0.2309699292 * sm),
    green: channel(-1.2684380046 * lm + 2.6097574011 * mm - 0.3413193965 * sm),
    blue: channel(-0.0041960863 * lm - 0.7034186147 * mm + 1.7076147010 * sm),
  );
}

/// The same colour, darkened only as far as white text on it needs (contrast 4.5 to 1).
Color readable(Color c) {
  while (1.05 / (c.computeLuminance() + 0.05) < 4.5) {
    c = Color.from(alpha: 1, red: c.r * 0.96, green: c.g * 0.96, blue: c.b * 0.96);
  }
  return c;
}

Color fromHex(String hex) => Color(0xFF000000 | int.parse(hex.substring(1), radix: 16));
String toHex(Color c) => '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';
bool isHex(Object? v) => v is String && RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(v);
