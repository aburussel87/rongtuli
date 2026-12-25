import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/live/live.dart';
import '../core/nav.dart';
import '../core/session.dart';
import '../core/theme/theme.dart';
import '../widgets/icons.dart';
import '../widgets/motion/paint_pan.dart';
import '../widgets/ui/tap.dart';
import 'nav_links.dart';

/// Phone navigation: a bottom bar with the five main destinations.
class MobileNav extends ConsumerWidget {
  const MobileNav({super.key});

  static const _items = [
    ('/', 'Feed', TIcons.home),
    ('/explore', 'Explore', TIcons.compass),
    ('/upload', 'Upload', TIcons.upload),
    ('/commissions', 'Commissions', TIcons.brush),
    ('/studio', 'Studio', TIcons.easel),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final here = ref.watch(herePathProvider);
    final me = ref.watch(meProvider);
    final at = _items.indexWhere((i) => i.$1 == '/' ? here == '/' : here.startsWith(i.$1));
    return Container(
      padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom),
      decoration: BoxDecoration(color: c.surface, border: Border(top: BorderSide(color: c.line))),
      child: Center(
        heightFactor: 1,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 512),
          child: LayoutBuilder(builder: (context, box) {
            final width = box.maxWidth / _items.length;
            return SizedBox(
              height: 60,
              child: Stack(clipBehavior: Clip.none, children: [
                // A bar along the top edge that glides to the open page.
                if (at >= 0)
                  AnimatedPositioned(
                    duration: const Duration(milliseconds: 500),
                    curve: const Cubic(0.2, 0.8, 0.2, 1),
                    left: at * width + 20,
                    top: -1,
                    width: width - 40,
                    height: 3,
                    child: DecoratedBox(decoration: BoxDecoration(color: c.main, borderRadius: const BorderRadius.vertical(bottom: Radius.circular(3)))),
                  ),
                Row(children: [
                  for (final (i, (path, label, icon)) in _items.indexed)
                    Expanded(
                      child: Tap(
                        label: label,
                        selected: i == at,
                        shrink: 0.9,
                        onTap: () => context.open(me != null || i < 2 ? path : loginFor(path)),
                        child: SizedBox.expand(child: _item(context, label, icon, on: i == at, primary: path == '/upload')),
                      ),
                    ),
                ]),
              ]),
            );
          }),
        ),
      ),
    );
  }

  Widget _item(BuildContext context, String label, TulioIcon icon, {required bool on, required bool primary}) {
    final colour = on ? context.c.primaryText : context.c.muted;
    return Column(mainAxisAlignment: MainAxisAlignment.center, spacing: 2, children: [
      if (primary)
        SizedBox.square(dimension: 32, child: PaintPan(shape: BoxShape.circle, shadow: context.c.popShadow(), child: Center(child: Ico(icon, size: 18, colour: Colors.white))))
      else
        Ico(icon, size: 22, colour: colour),
      Text(label, maxLines: 1, style: context.text(10.5, weight: 600, colour: colour, height: 1.3)),
    ]);
  }
}
