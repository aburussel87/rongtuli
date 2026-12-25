import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../icons.dart';
import 'tap.dart';

class TabItem<T> {
  const TabItem(this.value, this.label, this.icon, {this.count});
  final T value;
  final String label;
  final TulioIcon icon;
  final int? count;
}

/// Sections of a page, always in one line. Laptops show their names; phones show icons, with the name
/// beside the selected one.
class Tabs<T> extends StatelessWidget {
  const Tabs({super.key, required this.tabs, required this.value, required this.onChanged});
  final List<TabItem<T>> tabs;
  final T value;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final wide = context.isWide;
    Widget tab(TabItem<T> t) {
      final on = t.value == value;
      return Tap(
        label: t.label,
        selected: on,
        onTap: () => onChanged(t.value),
        builder: (context, hover, _) => AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          height: 44,
          padding: EdgeInsets.symmetric(horizontal: wide ? 16 : 4),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(width: 3, color: c.main.withValues(alpha: on ? 1 : 0)))),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, mainAxisSize: MainAxisSize.min, spacing: 6, children: [
            if (!wide) Ico(t.icon, colour: on ? c.primaryText : c.muted),
            if (wide || on) Flexible(child: ExcludeSemantics(child: Text(t.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(wide ? 14 : 13, weight: 600, colour: on || hover ? c.ink : c.muted, height: 1.2)))),
            if (t.count != null) Text('${t.count}', style: context.text(12, colour: c.muted, height: 1.2)),
          ]),
        ),
        child: const SizedBox(),
      );
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 20),
      decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.line))),
      child: Row(spacing: wide ? 4 : 0, children: [
        for (final t in tabs)
          if (wide) tab(t) else Expanded(flex: t.value == value ? 2 : 1, child: tab(t)),
      ]),
    );
  }
}
