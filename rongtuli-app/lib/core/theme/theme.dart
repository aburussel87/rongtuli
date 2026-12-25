import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers.dart';
import 'colours.dart';
import 'look.dart';

export 'colours.dart';
export 'look.dart' show Section;

class LookController extends Notifier<Look> {
  static const _key = 'tulio-theme';

  @override
  Look build() => Look.parse(ref.watch(prefsProvider).getString(_key));

  void change(Look look) {
    state = look;
    ref.read(prefsProvider).setString(_key, look.encode());
  }
}

final lookProvider = NotifierProvider<LookController, Look>(LookController.new);

/// Bangla is written in Tiro Bangla, next to any of the fonts.
const _bangla = ['TiroBangla'];
const cardRadius = 24.0;

ThemeData themeOf(Look look) {
  final c = TulioColours.of(look);
  final brightness = c.dark ? Brightness.dark : Brightness.light;
  return ThemeData(
    brightness: brightness,
    fontFamily: look.font.family,
    fontFamilyFallback: _bangla,
    scaffoldBackgroundColor: c.page,
    canvasColor: c.surface,
    dividerColor: c.line,
    // Not Flutter's tighter layout for computers: the website has one size.
    visualDensity: VisualDensity.standard,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Colors.transparent,
    hoverColor: Colors.transparent,
    colorScheme: ColorScheme.fromSeed(seedColor: c.main, brightness: brightness, primary: c.main, surface: c.surface, onSurface: c.ink, error: c.bad),
    textSelectionTheme: TextSelectionThemeData(cursorColor: c.primaryText, selectionColor: c.main.withValues(alpha: 0.25), selectionHandleColor: c.main),
    sliderTheme: SliderThemeData(activeTrackColor: c.main, inactiveTrackColor: c.surface2, thumbColor: c.main),
    extensions: [c],
  );
}

/// iPhones and Android phones and tablets: fingers, not a mouse.
bool get isTouch => defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS;

extension Style on BuildContext {
  TulioColours get c => Theme.of(this).extension<TulioColours>()!;

  /// Text of a size, in the chosen font. `weight` as in CSS: 400 to 800.
  TextStyle text(double size, {int weight = 400, Color? colour, double? height, double spacing = 0}) => TextStyle(
        inherit: true,
        fontFamily: Theme.of(this).textTheme.bodyMedium!.fontFamily,
        fontFamilyFallback: _bangla,
        fontSize: size,
        fontWeight: FontWeight.values[weight ~/ 100 - 1],
        fontVariations: [FontVariation.weight(weight.toDouble())],
        color: colour ?? c.ink,
        height: height ?? (size >= 20 ? 1.2 : 1.45),
        letterSpacing: spacing * size,
        decoration: TextDecoration.none,
      );

  /// Titles.
  TextStyle title(double size, {int weight = 700, Color? colour}) => text(size, weight: weight, colour: colour, height: 1.12, spacing: -0.025);
}
