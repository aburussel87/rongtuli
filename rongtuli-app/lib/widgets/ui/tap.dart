import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';

/// Anything that can be pressed: shrinks a little under a finger, shows a hand under a mouse, and works
/// with the keyboard and screen readers.
class Tap extends StatefulWidget {
  const Tap({super.key, required this.onTap, required this.child, this.label, this.shrink = 1, this.selected, this.radius = 12, this.builder});

  final VoidCallback? onTap;
  final Widget child;
  final String? label;
  final double shrink;
  final bool? selected;
  final double radius;

  /// To look different under the mouse.
  final Widget Function(BuildContext context, bool hovered, Widget child)? builder;

  @override
  State<Tap> createState() => _TapState();
}

class _TapState extends State<Tap> {
  bool _down = false, _hover = false, _focus = false;

  @override
  Widget build(BuildContext context) {
    final on = widget.onTap != null;
    var child = widget.builder?.call(context, _hover && on, widget.child) ?? widget.child;
    if (widget.shrink != 1) child = AnimatedScale(scale: _down ? widget.shrink : 1, duration: const Duration(milliseconds: 150), child: child);
    return Semantics(
      button: true,
      enabled: on,
      label: widget.label,
      selected: widget.selected,
      child: FocusableActionDetector(
        enabled: on,
        mouseCursor: on ? SystemMouseCursors.click : MouseCursor.defer,
        onShowHoverHighlight: (v) => setState(() => _hover = v),
        onShowFocusHighlight: (v) => setState(() => _focus = v),
        actions: {
          ActivateIntent: CallbackAction<ActivateIntent>(onInvoke: (_) => widget.onTap?.call()),
          ButtonActivateIntent: CallbackAction<ButtonActivateIntent>(onInvoke: (_) => widget.onTap?.call()),
        },
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onTap,
          onTapDown: on ? (_) => setState(() => _down = true) : null,
          onTapUp: (_) => setState(() => _down = false),
          onTapCancel: () => setState(() => _down = false),
          child: _focus
              ? DecoratedBox(
                  position: DecorationPosition.foreground,
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(widget.radius), border: Border.all(color: context.c.main, width: 2)),
                  child: child,
                )
              : child,
        ),
      ),
    );
  }
}
