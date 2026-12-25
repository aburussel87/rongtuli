import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/live/live.dart';
import '../core/theme/screen.dart';
import 'ambient.dart';
import 'announcement.dart';
import 'header.dart';
import 'mobile_nav.dart';
import 'side_panel.dart';

/// What surrounds every page: header, navbar, and the bottom bar on phones.
class SiteShell extends ConsumerWidget {
  const SiteShell({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final laptop = context.isLaptop;
    final here = ref.watch(herePathProvider);
    // On phones an open chat has the whole screen.
    final alone = !context.isMedium && here.startsWith('/messages/');
    return PopScope(
      // Android's back button: from any main page to the feed, and from the feed out of the app.
      canPop: here == '/' || GoRouter.of(context).canPop(),
      onPopInvokedWithResult: (popped, _) => popped ? null : context.go('/'),
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: Stack(children: [
          const Positioned.fill(child: Ambient()),
          Column(children: [
            if (!alone) const Header(),
            if (!alone) const Announcement(),
            Expanded(
              child: MediaQuery.removePadding(
                context: context,
                removeTop: !alone,
                removeBottom: !laptop && !alone,
                child: laptop
                    ? Center(
                        child: ConstrainedBox(
                          constraints: BoxConstraints(maxWidth: context.maxPage),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 24),
                            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [const SidePanel(), const SizedBox(width: 24), Expanded(child: child)]),
                          ),
                        ),
                      )
                    : child,
              ),
            ),
            if (!laptop && !alone && MediaQuery.viewInsetsOf(context).bottom == 0) const MobileNav(),
          ]),
        ]),
      ),
    );
  }
}
