import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../loader/loader.dart';
import 'tap.dart';

enum Btn { primary, dark, soft, ghost, good, danger, white, glass }

/// The website's `.btn`.
class Button extends StatelessWidget {
  const Button(this.label, {super.key, required this.onTap, this.kind = Btn.primary, this.small = false, this.busy = false, this.wide = false, this.height, this.icon, this.after, this.radius = 999, this.colour});

  final String label;

  /// Null: can't be pressed.
  final VoidCallback? onTap;
  final Btn kind;
  final bool small, busy, wide;
  final double? height;
  final Widget? icon, after;
  final double radius;

  /// The text's colour, where the kind's own doesn't fit.
  final Color? colour;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final on = onTap != null && !busy;
    return Opacity(
      opacity: on ? 1 : 0.55,
      child: Tap(
        onTap: on ? onTap : null,
        shrink: 0.95,
        radius: radius,
        builder: (context, hover, _) {
          final (Color? fill, Color text) = switch (kind) {
            Btn.primary => (null, Colors.white),
            Btn.dark => (hover ? (c.dark ? c.main : c.ink2) : c.inkFill, Colors.white),
            Btn.soft => hover ? (c.inkFill, Colors.white) : (c.surface, c.ink),
            Btn.ghost => (hover ? c.surface2 : Colors.transparent, c.ink2),
            Btn.good => (c.good, Colors.white),
            Btn.danger => (c.bad, Colors.white),
            Btn.white => (Colors.white, night),
            Btn.glass => (Colors.white.withValues(alpha: hover ? 0.25 : 0.15), Colors.white),
          };
          final colour = this.colour ?? text;
          return AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            width: wide ? double.infinity : null,
            height: height ?? (small ? 36 : 44),
            padding: EdgeInsets.symmetric(horizontal: small ? 16 : 20),
            decoration: BoxDecoration(
              color: fill,
              // Hovering pulls the rest of the paint across.
              gradient: kind == Btn.primary ? LinearGradient(begin: Alignment(hover ? -5 : -1, -0.2), end: Alignment(hover ? 1 : 5, 0.2), colors: [c.main, c.main, c.deep2, c.deep3], stops: const [0, 0.34, 0.62, 1]) : null,
              borderRadius: BorderRadius.circular(radius),
              border: kind == Btn.soft && !hover ? Border.all(color: c.line) : null,
              boxShadow: switch (kind) { Btn.primary => c.popShadow(), Btn.soft => c.softShadow, _ => null },
            ),
            child: DefaultTextStyle.merge(
              style: context.text(small ? context.px(13) : 14, weight: 600, colour: colour, height: 1.2),
              child: IconTheme.merge(
                data: IconThemeData(color: colour),
                child: Row(
                  mainAxisSize: wide ? MainAxisSize.max : MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  spacing: 8,
                  children: [if (busy) Spinner(colour: colour) else ?icon, Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis)), ?after],
                ),
              ),
            ),
          );
        },
        child: const SizedBox(),
      ),
    );
  }
}

/// A word that leads somewhere.
class TextLink extends StatelessWidget {
  const TextLink(this.label, {super.key, required this.onTap, this.size = 14, this.weight = 600, this.colour});
  final String label;
  final VoidCallback? onTap;
  final double size;
  final int weight;
  final Color? colour;

  @override
  Widget build(BuildContext context) => Tap(
        onTap: onTap,
        builder: (context, hover, _) => Text(label,
            style: context.text(size, weight: weight, colour: colour ?? context.c.primaryText).copyWith(decoration: hover ? TextDecoration.underline : null, decorationColor: colour ?? context.c.primaryText)),
        child: const SizedBox(),
      );
}

/// A round button with only an icon.
class IconTap extends StatelessWidget {
  const IconTap({super.key, required this.label, required this.onTap, required this.child, this.pad = 8, this.selected});
  final String label;
  final VoidCallback? onTap;
  final Widget child;
  final double pad;
  final bool? selected;

  @override
  Widget build(BuildContext context) => Tap(
        label: label,
        onTap: onTap,
        shrink: 0.9,
        radius: 999,
        selected: selected,
        builder: (context, hover, child) => AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          padding: EdgeInsets.all(pad),
          decoration: BoxDecoration(shape: BoxShape.circle, color: context.c.surface2.withValues(alpha: hover ? 1 : 0)),
          child: child,
        ),
        child: child,
      );
}
