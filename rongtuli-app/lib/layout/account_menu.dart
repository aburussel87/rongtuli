import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/nav.dart';
import '../core/session.dart';
import '../core/theme/theme.dart';
import '../core/toasts.dart';
import '../features/auth/log_out.dart';
import '../widgets/ui/avatar.dart';
import '../widgets/ui/tap.dart';

/// The photo in the top right corner, with profile, settings and log out under it. Everything else is
/// in the left navbar.
class AccountMenu extends ConsumerStatefulWidget {
  const AccountMenu({super.key, required this.me});
  final Me me;

  @override
  ConsumerState<AccountMenu> createState() => _AccountMenuState();
}

class _AccountMenuState extends ConsumerState<AccountMenu> {
  final _menu = OverlayPortalController();
  final _anchor = LayerLink();

  Future<void> _logOut() async {
    _menu.hide();
    try {
      await logOut(ref);
      if (mounted) context.open('/');
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = widget.me;
    return CompositedTransformTarget(
      link: _anchor,
      child: OverlayPortal(
        controller: _menu,
        overlayChildBuilder: (context) => Stack(children: [
          Positioned.fill(child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: _menu.hide)),
          CompositedTransformFollower(link: _anchor, targetAnchor: Alignment.bottomRight, followerAnchor: Alignment.topRight, offset: const Offset(0, 12), child: Align(alignment: Alignment.topRight, child: _panel(context, me))),
        ]),
        child: Tap(label: 'Account menu', radius: 99, onTap: _menu.toggle, child: Avatar(name: me.displayName, username: me.username, url: me.avatarUrl, size: 36)),
      ),
    );
  }

  Widget _panel(BuildContext context, Me me) {
    final c = context.c;
    Widget item(String label, VoidCallback onTap, {bool bad = false}) => Tap(
          onTap: onTap,
          builder: (context, hover, _) => Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(color: hover ? (bad ? c.badSoft : c.surface2) : null, borderRadius: BorderRadius.circular(12)),
            child: Text(label, style: context.text(14, weight: 500, colour: bad ? c.badText : c.ink)),
          ),
          child: const SizedBox(),
        );
    void go(String path) {
      _menu.hide();
      this.context.open(path);
    }

    return Material(
      type: MaterialType.transparency,
      child: Container(
        width: 240,
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(cardRadius), border: Border.all(color: c.line), boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 32, spreadRadius: -8, offset: Offset(0, 14))]),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(me.displayName, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
              Text('@${me.username}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
            ]),
          ),
          Container(height: 1, margin: const EdgeInsets.symmetric(vertical: 4), color: c.line),
          item('My profile', () => go('/@${me.username}')),
          item('Settings', () => go('/settings')),
          item('Log out', _logOut, bad: true),
        ]),
      ),
    );
  }
}
