import 'package:material_ui/material_ui.dart';

import '../core/theme/theme.dart';
import '../widgets/icons.dart';
import '../widgets/logo/logo.dart';
import '../widgets/ui/button.dart';
import 'footer_links.dart';
import 'side_nav.dart';

/// Phones and small tablets: slides the left navbar in over the page.
Future<void> showNavDrawer(BuildContext context) => showGeneralDialog<void>(
      context: context,
      useRootNavigator: false,
      barrierDismissible: true,
      barrierLabel: 'Close menu',
      barrierColor: Colors.black.withValues(alpha: 0.5),
      transitionDuration: const Duration(milliseconds: 220),
      transitionBuilder: (_, animation, _, child) =>
          SlideTransition(position: Tween(begin: const Offset(-1, 0), end: Offset.zero).animate(CurvedAnimation(parent: animation, curve: Curves.easeOutCubic)), child: child),
      pageBuilder: (context, _, _) {
        final media = MediaQuery.of(context);
        void close() => Navigator.of(context).pop();
        return Align(
          alignment: Alignment.centerLeft,
          child: GestureDetector(
            onHorizontalDragEnd: (d) => (d.primaryVelocity ?? 0) < -200 ? close() : null,
            child: Material(
              color: context.c.surface,
              clipBehavior: Clip.antiAlias,
              borderRadius: const BorderRadius.horizontal(right: Radius.circular(28)),
              child: SizedBox(
                width: (media.size.width * 0.85).clamp(0, 288),
                height: double.infinity,
                child: CustomScrollView(slivers: [
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(16, 16 + media.padding.top, 16, 16),
                    sliver: SliverList.list(children: [
                      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [const Logo(), IconTap(label: 'Close menu', onTap: close, child: Ico(TIcons.close, colour: context.c.muted))]),
                      const SizedBox(height: 16),
                      SideNav(onNavigate: close, dealIn: true),
                    ]),
                  ),
                  SliverFillRemaining(
                    hasScrollBody: false,
                    child: Align(alignment: Alignment.bottomLeft, child: Padding(padding: EdgeInsets.fromLTRB(28, 0, 28, 16 + media.padding.bottom), child: FooterLinks(onNavigate: close))),
                  ),
                ]),
              ),
            ),
          ),
        );
      },
    );
