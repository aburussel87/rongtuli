import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/theme/screen.dart';
import '../core/theme/theme.dart';
import '../widgets/icons.dart';
import '../widgets/ui/ui.dart';
import 'nav_links.dart';
import 'page_paint.dart';

/// The top of a page's box: the section's icon in its paint, the title, a line about it and an action.
class PageHeader extends StatelessWidget {
  const PageHeader({super.key, required this.title, this.note, this.guide, this.action, this.icon});
  final String title;
  final String? note;

  /// The page that explains it, linked after the note.
  final String? guide;
  final Widget? action;
  final TulioIcon? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final wide = context.isWide;
    final paint = PagePaint.of(context);
    final icon = this.icon ?? sectionOf(GoRouterState.of(context).uri.path)?.icon;
    final heading = Row(spacing: 14, children: [
      if (icon != null)
        Container(
          width: wide ? 48 : 44,
          height: wide ? 48 : 44,
          decoration: BoxDecoration(color: paint, borderRadius: BorderRadius.circular(16), boxShadow: [BoxShadow(color: paint, blurRadius: 20, spreadRadius: -10, offset: const Offset(0, 10))]),
          child: Center(child: Ico(icon, size: 22, colour: Colors.white)),
        ),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 2, children: [
          Semantics(header: true, child: Text(title, style: context.title(wide ? 28 : 22, weight: 800))),
          if (note != null) Prose(guide == null ? note! : '$note [Learn more]($guide)', colour: c.muted),
        ]),
      ),
    ]);
    return Container(
      margin: const EdgeInsets.only(bottom: 24),
      padding: const EdgeInsets.only(bottom: 20),
      decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.line))),
      child: action == null
          ? heading
          : wide
              ? Row(spacing: 24, children: [Expanded(child: heading), action!])
              : Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [heading, action!]),
    );
  }
}
