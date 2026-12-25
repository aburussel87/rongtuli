import 'package:material_ui/material_ui.dart';

import '../core/theme/screen.dart';
import '../core/theme/theme.dart';
import '../widgets/icons.dart';
import '../widgets/ui/tap.dart';
import 'nav_links.dart';

/// The site's main links, with a pill of paint that glides to the open one and takes on its colour.
class NavList extends StatelessWidget {
  const NavList({super.key, required this.current, required this.counts, required this.onOpen, this.dealIn = false});
  final NavLink? current;
  final Map<String, int> counts;
  final void Function(NavLink) onOpen;

  /// A phone's menu deals its links in one after another.
  final bool dealIn;

  static const _row = 48.0, _gap = 4.0;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final at = current == null ? -1 : navLinks.indexOf(current!);
    final paint = c.sections[current?.section ?? Section.feed]!;
    return SizedBox(
      height: navLinks.length * (_row + _gap) - _gap,
      child: Stack(children: [
        if (at >= 0)
          AnimatedPositioned(
            duration: const Duration(milliseconds: 500),
            // --spring
            curve: const Cubic(0.3, 1.35, 0.5, 1),
            top: at * (_row + _gap),
            left: 0,
            right: 0,
            height: _row,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 400),
              decoration: BoxDecoration(
                color: paint,
                borderRadius: BorderRadius.circular(16),
                boxShadow: [BoxShadow(color: paint, blurRadius: c.dark ? 30 : 24, spreadRadius: c.dark ? -6 : -12, offset: Offset(0, c.dark ? 0 : 12))],
              ),
            ),
          ),
        for (final (i, link) in navLinks.indexed)
          Positioned(top: i * (_row + _gap), left: 0, right: 0, height: _row, child: dealIn ? _DealIn(i, child: _link(context, link)) : _link(context, link)),
      ]),
    );
  }

  Widget _link(BuildContext context, NavLink link) {
    final c = context.c;
    final on = link == current;
    final paint = c.sections[link.section]!;
    final tint = c.tint(paint);
    final count = counts[link.path] ?? 0;
    return Tap(
      label: count > 0 ? '${link.label}, $count new' : link.label,
      selected: on,
      shrink: 0.97,
      radius: 16,
      onTap: () => onOpen(link),
      builder: (context, hover, _) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8),
        child: Row(spacing: 12, children: [
          AnimatedRotation(
            turns: hover ? -8 / 360 : 0,
            duration: const Duration(milliseconds: 300),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 300),
              width: 32,
              height: 32,
              decoration: BoxDecoration(color: on ? Colors.white.withValues(alpha: 0.2) : (hover ? paint : tint.withValues(alpha: 0.12)), borderRadius: BorderRadius.circular(12)),
              child: Center(child: Ico(link.icon, size: 18, stroke: 2, colour: on || hover ? Colors.white : tint)),
            ),
          ),
          Expanded(
            child: AnimatedSlide(
              offset: Offset(hover && !on ? 0.03 : 0, 0),
              duration: const Duration(milliseconds: 300),
              child: Text(link.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(context.px(15), weight: on ? 600 : 500, colour: on ? Colors.white : (hover ? tint : c.ink2))),
            ),
          ),
          if (count > 0)
            Container(
              height: 20,
              constraints: const BoxConstraints(minWidth: 20),
              padding: const EdgeInsets.symmetric(horizontal: 6),
              decoration: BoxDecoration(color: on ? Colors.white : badgeRed, borderRadius: BorderRadius.circular(99)),
              child: Center(widthFactor: 1, child: Text(count > 99 ? '99+' : '$count', style: context.text(11, weight: 700, colour: on ? night : Colors.white, height: 1.1))),
            ),
        ]),
      ),
      child: const SizedBox(),
    );
  }
}

class _DealIn extends StatelessWidget {
  const _DealIn(this.index, {required this.child});
  final int index;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final wait = 60 + index * 32;
    return TweenAnimationBuilder(
      tween: Tween<double>(begin: 0, end: 1),
      duration: Duration(milliseconds: wait + 450),
      curve: Interval(wait / (wait + 450), 1, curve: const Cubic(0.2, 0.8, 0.2, 1)),
      builder: (_, v, child) => Opacity(opacity: v.clamp(0, 1), child: Transform.translate(offset: Offset(-28 * (1 - v), 0), child: child)),
      child: child,
    );
  }
}
