import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';

/// Whether what is inside sits in a page's box, where cards look different.
class InBox extends InheritedWidget {
  const InBox({super.key, required super.child, this.value = true});
  final bool value;

  static bool of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<InBox>()?.value ?? false;

  @override
  bool updateShouldNotify(InBox old) => old.value != value;
}

/// The website's `.card`: white on the page, tinted with a fine line inside a page's box.
class TulioCard extends StatelessWidget {
  const TulioCard({super.key, required this.child, this.padding, this.clip = false, this.radius = cardRadius});
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final bool clip;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final inBox = InBox.of(context);
    final shape = BorderRadius.circular(radius);
    return Container(
      padding: padding,
      clipBehavior: clip ? Clip.antiAlias : Clip.none,
      decoration: BoxDecoration(
        color: inBox ? c.raised : c.surface,
        borderRadius: shape,
        border: inBox ? Border.all(color: c.line.withValues(alpha: 0.8)) : (c.dark ? Border.all(color: Colors.white.withValues(alpha: 0.05)) : null),
        boxShadow: inBox ? null : c.softShadow,
      ),
      child: child,
    );
  }
}
