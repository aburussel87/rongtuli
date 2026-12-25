import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../plan/plan_notice.dart';

const _links = [
  ('/studio', 'Dashboard', TIcons.studio),
  ('/studio/orders', 'Orders', TIcons.box),
  ('/studio/artworks', 'Artworks', TIcons.images),
  ('/studio/commissions', 'Commissions', TIcons.brush),
  ('/studio/payouts', 'Payouts', TIcons.wallet),
  ('/studio/promote', 'Promote', TIcons.megaphone),
  ('/studio/plan', 'Plan', TIcons.shield),
];

/// What every page of the seller studio has around it.
class StudioBody extends StatelessWidget {
  const StudioBody({super.key, required this.title, this.note, required this.slivers, this.onRefresh});

  /// Null: the page has its own title.
  final String? title;
  final String? note;
  final List<Widget> slivers;
  final Future<void> Function()? onRefresh;

  @override
  Widget build(BuildContext context) => PageBody(onRefresh: onRefresh, slivers: [
        SliverToBoxAdapter(
          child: Stacked(gap: 0, [
            PageHeader(title: 'Seller studio', note: 'Your art, sales and commissions.', action: Button('Upload art', small: true, onTap: () => context.open('/upload'))),
            const _StudioNav(),
            const PlanNotice(),
            if (title != null) Semantics(header: true, child: Text(title!, style: context.title(20))),
            if (note != null) Padding(padding: const EdgeInsets.only(top: 4), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 672), child: Prose(note!, colour: context.c.muted))),
            if (title != null) const SizedBox(height: 20),
          ]),
        ),
        ...slivers,
      ]);
}

/// One line at every width. Narrow screens: icons, with the name beside the open one.
class _StudioNav extends StatelessWidget {
  const _StudioNav();

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final here = GoRouterState.of(context).uri.path;
    final open = _links.lastWhere((l) => here == l.$1 || here.startsWith('${l.$1}/'), orElse: () => _links.first).$1;
    return Semantics(
      container: true,
      label: 'Studio',
      child: Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: LayoutBuilder(builder: (context, box) {
          final words = box.maxWidth >= 820;
          Widget link((String, String, TulioIcon) l) {
            final on = l.$1 == open;
            return Tap(
              label: l.$2,
              selected: on,
              radius: 99,
              onTap: () => context.go(l.$1),
              builder: (context, hover, _) => AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                height: 36,
                padding: EdgeInsets.symmetric(horizontal: words ? 16 : 6),
                decoration: BoxDecoration(color: on ? c.inkFill : c.inkFill.withValues(alpha: 0), borderRadius: BorderRadius.circular(99)),
                child: Row(mainAxisSize: words ? MainAxisSize.min : MainAxisSize.max, mainAxisAlignment: MainAxisAlignment.center, spacing: 6, children: [
                  if (!words) Ico(l.$3, colour: on ? Colors.white : c.muted),
                  if (words || on)
                    Flexible(child: ExcludeSemantics(child: Text(l.$2, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(words ? 14 : 13, weight: 600, height: 1.2, colour: on ? Colors.white : (hover ? c.ink : c.muted))))),
                ]),
              ),
              child: const SizedBox(),
            );
          }

          return Align(
            alignment: Alignment.centerLeft,
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(color: c.page, borderRadius: BorderRadius.circular(99), border: Border.all(color: c.line)),
              child: words
                  ? Row(mainAxisSize: MainAxisSize.min, spacing: 4, children: [for (final l in _links) link(l)])
                  : Row(children: [for (final l in _links) Expanded(flex: l.$1 == open ? 34 : 10, child: link(l))]),
            ),
          );
        }),
      ),
    );
  }
}
