import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/counts.dart';
import '../core/live/live.dart';
import '../core/nav.dart';
import '../core/session.dart';
import 'nav_links.dart';
import 'nav_list.dart';

/// The site's main links. Used by the laptop's side panel and the phone's menu.
class SideNav extends ConsumerWidget {
  const SideNav({super.key, this.onNavigate, this.dealIn = false});
  final VoidCallback? onNavigate;
  final bool dealIn;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final counts = ref.watch(countsProvider).value;
    final me = ref.watch(meProvider);
    return Semantics(
      container: true,
      label: 'Main',
      child: NavList(
        current: sectionOf(ref.watch(herePathProvider)),
        counts: {'/cart': counts?.cart ?? 0, '/messages': counts?.messages ?? 0},
        dealIn: dealIn,
        onOpen: (link) {
          final path = me != null || link.open ? link.path : loginFor(link.path);
          onNavigate?.call();
          context.open(path);
        },
      ),
    );
  }
}
