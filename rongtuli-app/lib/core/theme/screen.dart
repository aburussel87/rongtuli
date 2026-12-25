import 'package:flutter/widgets.dart';

/// Laptops draw everything a little smaller, so a page fits the screen; full size from 1760 wide. The same
/// sum as `html { font-size }` on the website. Everything inside sees a larger screen instead.
class ScreenScale extends StatelessWidget {
  const ScreenScale({super.key, required this.child});
  final Widget child;

  static double of(double width) => width < 1024 ? 1 : (0.5417 + 0.0002604 * width).clamp(0.875, 1.0);

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final scale = of(media.size.width);
    if (scale == 1) return child;
    final size = media.size / scale;
    return FittedBox(
      fit: BoxFit.fill,
      child: SizedBox.fromSize(
        size: size,
        child: MediaQuery(
          data: media.copyWith(size: size, padding: media.padding / scale, viewPadding: media.viewPadding / scale, viewInsets: media.viewInsets / scale, devicePixelRatio: media.devicePixelRatio * scale),
          child: child,
        ),
      ),
    );
  }
}

/// The website's breakpoints, in the sizes seen inside [ScreenScale].
extension Screen on BuildContext {
  double get _width => MediaQuery.sizeOf(this).width;

  /// `sm:` tablets and up.
  bool get isWide => _width >= 640;
  bool get isMedium => _width >= 768;

  /// `lg:` the navbar is always on screen.
  bool get isLaptop => _width >= 1024;

  /// Room for the column beside the feed: 1120 real pixels.
  bool get hasRail => _width >= 1280;

  /// `max-w-[1400px]`, in real pixels.
  double get maxPage => _width <= 1400 ? 1400 : 1400 / _scale;
  /// A size the website gives in fixed pixels, which laptops don't shrink.
  double px(double size) => _width < 1024 ? size : size / _scale;

  double get _scale {
    // Undo ScreenScale: seen = real / scale(real).
    if (_width >= 1760) return 1;
    final real = 0.5417 * _width / (1 - 0.0002604 * _width);
    return ScreenScale.of(real < 1280 ? 1024 : real);
  }
}
