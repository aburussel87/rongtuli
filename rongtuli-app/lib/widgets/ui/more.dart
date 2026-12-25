import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../icons.dart';
import 'layout.dart';
import 'tap.dart';

/// Something folded away under its name.
class More extends StatefulWidget {
  const More(this.title, {super.key, required this.children, this.line = true});
  final String title;
  final List<Widget> children;

  /// A line above it.
  final bool line;

  @override
  State<More> createState() => _MoreState();
}

class _MoreState extends State<More> {
  bool _open = false;

  @override
  Widget build(BuildContext context) => Container(
        padding: widget.line ? const EdgeInsets.only(top: 16) : EdgeInsets.zero,
        decoration: widget.line ? BoxDecoration(border: Border(top: BorderSide(color: context.c.line))) : null,
        child: Stacked(gap: 12, [
          Semantics(
            expanded: _open,
            child: Tap(
              onTap: () => setState(() => _open = !_open),
              child: Row(spacing: 8, children: [
                AnimatedRotation(turns: _open ? 0.25 : 0, duration: const Duration(milliseconds: 150), child: Ico(TIcons.chevronRight, size: 16, colour: context.c.muted)),
                Expanded(child: Text(widget.title, style: context.text(14, weight: 600))),
              ]),
            ),
          ),
          if (_open) ...widget.children,
        ]),
      );
}
