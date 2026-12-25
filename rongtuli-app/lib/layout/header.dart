import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/counts.dart';
import '../core/nav.dart';
import '../core/session.dart';
import '../core/theme/screen.dart';
import '../core/theme/theme.dart';
import '../features/push/notify_me_button.dart';
import '../widgets/icons.dart';
import '../widgets/logo/logo.dart';
import '../widgets/ui/button.dart';
import 'account_menu.dart';
import 'count_badge.dart';
import 'nav_drawer.dart';
import 'nav_links.dart';
import 'search_box.dart';

class Header extends ConsumerStatefulWidget {
  const Header({super.key});

  @override
  ConsumerState<Header> createState() => _HeaderState();
}

class _HeaderState extends ConsumerState<Header> {
  /// Phones: the search box lies over the whole header.
  bool _searching = false;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final media = MediaQuery.of(context);
    final pad = context.isWide ? 24.0 : 16.0;
    return Container(
      padding: EdgeInsets.only(top: media.padding.top),
      decoration: BoxDecoration(color: c.page.withValues(alpha: 0.8), border: Border(bottom: BorderSide(color: c.line.withValues(alpha: 0.7)))),
      child: Center(
        heightFactor: 1,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: context.maxPage),
          child: SizedBox(
            height: 64,
            child: Padding(padding: EdgeInsets.symmetric(horizontal: pad), child: _searching && !context.isMedium ? _search() : _bar(context)),
          ),
        ),
      ),
    );
  }

  Widget _search() {
    void close() => setState(() => _searching = false);
    return Row(spacing: 8, children: [
      Expanded(child: SearchBox(autofocus: true, onSearch: close)),
      IconTap(label: 'Close search', onTap: close, child: Ico(TIcons.close, colour: context.c.muted)),
    ]);
  }

  Widget _bar(BuildContext context) {
    final session = ref.watch(sessionProvider);
    final counts = ref.watch(countsProvider).value;
    final me = session.value;
    final width = MediaQuery.sizeOf(context).width;
    return Row(children: [
      if (!context.isLaptop) ...[
        Transform.translate(
          offset: const Offset(-8, 0),
          child: IconTap(label: 'Open menu', onTap: () => showNavDrawer(context), child: CountBadge(count: counts?.messages ?? 0, child: const Ico(TIcons.menu))),
        ),
        const SizedBox(width: 4),
      ],
      Logo(name: width >= 380),
      if (context.isMedium)
        const Expanded(child: Align(alignment: Alignment.centerLeft, child: Padding(padding: EdgeInsets.only(left: 20, right: 12), child: SizedBox(width: 448, child: SearchBox()))))
      else ...[
        const Spacer(),
        IconTap(label: 'Search', onTap: () => setState(() => _searching = true), child: const Ico(TIcons.search)),
      ],
      Row(spacing: context.isWide ? 8 : 4, children: [
        if (me != null) ...[
          const NotifyMeButton(),
          IconTap(label: 'Notifications', onTap: () => context.open('/notifications'), child: CountBadge(count: counts?.notifications ?? 0, child: const Ico(TIcons.bell))),
          IconTap(label: 'Cart', onTap: () => context.open('/cart'), child: CountBadge(count: counts?.cart ?? 0, child: const Ico(TIcons.cart))),
        ],
        if (context.isWide) Button('Upload', small: true, onTap: () => context.open(me != null ? '/upload' : loginFor('/upload'))),
        if (me != null)
          AccountMenu(me: me)
        else if (session.isLoading)
          Container(width: 36, height: 36, decoration: BoxDecoration(shape: BoxShape.circle, color: context.c.surface2))
        else
          Button('Log in', small: true, kind: Btn.soft, onTap: () => context.open('/login')),
      ]),
    ]);
  }
}
