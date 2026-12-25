import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../data/models.dart';

/// "hold": held with a finger. "more": the ⋮ button or a right-click. "react": the smiley button.
enum MenuMode { hold, more, react }

typedef MenuItem = ({String label, TulioIcon icon, VoidCallback run, bool danger});

/// A message's options. Phones and touchscreens: the message lifted above the dimmed chat, the reactions just above it and
/// the actions in a bar at the bottom. Computers: the smiley opens the reactions; ⋮ or a right-click a menu.
Future<void> showMessageMenu(BuildContext context, {required Rect at, required MenuMode mode, required Widget copy, required bool mine, required String? myEmoji, required ValueChanged<String> onReact, required List<MenuItem> items}) {
  final phone = MediaQuery.sizeOf(context).width < 640 || isTouch || mode == MenuMode.hold;
  return showGeneralDialog<void>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Close',
    barrierColor: phone ? context.c.ink.withValues(alpha: context.c.dark ? 0.15 : 0.4) : Colors.transparent,
    transitionDuration: const Duration(milliseconds: 160),
    transitionBuilder: (_, animation, _, child) => FadeTransition(opacity: animation, child: child),
    pageBuilder: (context, animation, _) {
      final c = context.c;
      final media = MediaQuery.of(context);
      final size = media.size;
      void pick(VoidCallback run) {
        Navigator.of(context).pop();
        run();
      }

      double left(double width) => math.min(size.width - width - 8, math.max(8, mine ? at.right - width : at.left));
      final emojis = _EmojiBar(mine: myEmoji, big: phone, onPick: (e) => pick(() => onReact(e)));

      if (phone) {
        // Keep the lifted message clear of the action bar, with room above it for the reactions.
        final shown = math.min(at.height, 260.0);
        final top = math.max(76.0 + media.padding.top, math.min(at.top, size.height - 112 - media.padding.bottom - shown - 16));
        return Material(
          type: MaterialType.transparency,
          child: Stack(children: [
            Positioned(
              left: at.left,
              top: top,
              width: at.width,
              height: shown,
              child: IgnorePointer(child: ClipRect(child: OverflowBox(alignment: Alignment.topCenter, maxHeight: double.infinity, child: copy))),
            ),
            Positioned(top: top - 60, left: left(_EmojiBar.widthOf(big: true)), child: emojis),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: SlideTransition(
                position: Tween(begin: const Offset(0, 1), end: Offset.zero).animate(CurvedAnimation(parent: animation, curve: Curves.easeOutCubic)),
                child: Container(
                  padding: EdgeInsets.fromLTRB(8, 12, 8, math.max(12, media.padding.bottom)),
                  decoration: BoxDecoration(color: c.surface, borderRadius: const BorderRadius.vertical(top: Radius.circular(24))),
                  child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
                    for (final it in items)
                      Tap(
                        label: it.label,
                        onTap: () => pick(it.run),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 8),
                          child: Column(mainAxisSize: MainAxisSize.min, spacing: 4, children: [
                            Container(width: 44, height: 44, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: it.danger ? c.badSoft : c.surface2), child: Ico(it.icon, size: 18, colour: it.danger ? c.badText : c.ink)),
                            ExcludeSemantics(child: Text(it.label, style: context.text(12, weight: 500, colour: it.danger ? c.badText : c.ink))),
                          ]),
                        ),
                      ),
                  ]),
                ),
              ),
            ),
          ]),
        );
      }

      if (mode == MenuMode.react) {
        return Material(type: MaterialType.transparency, child: Stack(children: [Positioned(top: at.top > 64 ? at.top - 54 : at.bottom + 6, left: left(_EmojiBar.widthOf(big: false)), child: emojis)]));
      }

      final height = items.length * 40.0 + 14;
      return Material(
        type: MaterialType.transparency,
        child: Stack(children: [
          Positioned(
            top: size.height - at.bottom > height + 12 ? at.bottom + 6 : math.max(8, at.top - height - 6),
            left: left(200),
            width: 200,
            child: Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line), boxShadow: _shadow),
              child: Column(children: [
                for (final it in items)
                  Tap(
                    label: it.label,
                    onTap: () => pick(it.run),
                    builder: (context, hover, child) => Container(
                      height: 40,
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(color: hover ? c.page : null, borderRadius: BorderRadius.circular(12)),
                      child: Row(spacing: 12, children: [Ico(it.icon, size: 18, colour: it.danger ? c.badText : c.ink), ExcludeSemantics(child: Text(it.label, style: context.text(14, weight: 500, colour: it.danger ? c.badText : c.ink)))]),
                    ),
                    child: const SizedBox(),
                  ),
              ]),
            ),
          ),
        ]),
      );
    },
  );
}

const _shadow = [BoxShadow(color: Color(0x29000000), blurRadius: 25, offset: Offset(0, 14), spreadRadius: -5)];

/// The reactions to choose from. Mine is marked; picking it again takes it back.
class _EmojiBar extends StatelessWidget {
  const _EmojiBar({required this.mine, required this.big, required this.onPick});
  final String? mine;
  final bool big;
  final ValueChanged<String> onPick;

  static double widthOf({required bool big}) => reactions.length * (big ? 46 : 42) + 8;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final size = big ? 44.0 : 40.0;
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(99), border: Border.all(color: c.line), boxShadow: _shadow),
      child: Row(mainAxisSize: MainAxisSize.min, spacing: 2, children: [
        for (final e in reactions)
          Tap(
            label: 'React $e',
            selected: mine == e,
            onTap: () => onPick(e),
            builder: (context, hover, _) => AnimatedScale(
              scale: hover ? 1.2 : 1,
              duration: const Duration(milliseconds: 150),
              child: Container(
                width: size,
                height: size,
                alignment: Alignment.center,
                decoration: BoxDecoration(shape: BoxShape.circle, color: mine == e ? c.primarySoft : null),
                child: ExcludeSemantics(child: Text(e, style: context.text(big ? 26 : 23, height: 1.1))),
              ),
            ),
            child: const SizedBox(),
          ),
      ]),
    );
  }
}
