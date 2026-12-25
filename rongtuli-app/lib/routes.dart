import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoPage;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'core/live/live.dart';
import 'core/theme/theme.dart';
import 'features/artists/artist_page.dart';
import 'features/artists/following_page.dart';
import 'features/artworks/artwork_page.dart';
import 'features/artworks/saved_page.dart';
import 'features/auth/gate.dart';
import 'features/auth/sign_in_page.dart';
import 'features/auth/welcome_page.dart';
import 'features/explore/explore_page.dart';
import 'features/feed/feed_page.dart';
import 'features/notifications/notifications_page.dart';
import 'features/pages/coming_page.dart';
import 'features/pages/missing_page.dart';
import 'features/settings/settings_page.dart';
import 'layout/site_shell.dart';

/// Pages of the website still to be built here. They say so, and lead to the website.
const _coming = [
  '/cart', '/checkout', '/checkout/success', '/orders', '/orders/:id', '/disputes/:id', //
  '/commissions', '/commissions/:id', '/commission/:username', '/jobs', '/jobs/new', '/jobs/:id',
  '/messages', '/messages/:id', '/upload', '/pricing', '/help', '/about', '/legal/:slug', '/profile/edit',
  '/studio', '/studio/commissions', '/studio/plan', '/studio/promote', '/studio/orders', '/studio/orders/:id', '/studio/artworks', '/studio/payouts',
];

/// The same addresses as on the website, so any link opens in both.
final routerProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    routes: [
      GoRoute(path: '/login', pageBuilder: _page((_) => const SignInPage(key: ValueKey('login'), joining: false))),
      GoRoute(path: '/signup', pageBuilder: _page((_) => const SignInPage(key: ValueKey('signup'), joining: true))),
      GoRoute(path: '/welcome', pageBuilder: _page((_) => const WelcomePage())),
      ShellRoute(
        pageBuilder: (_, state, child) => NoTransitionPage(key: state.pageKey, child: SiteShell(child: child)),
        routes: [
          GoRoute(path: '/', pageBuilder: _page((_) => const FeedPage())),
          GoRoute(path: '/explore', pageBuilder: _page((_) => const ExplorePage())),
          GoRoute(path: '/art/:slug', pageBuilder: _page((s) => ArtworkPage(s.pathParameters['slug']!, key: ValueKey(s.pathParameters['slug'])))),
          GoRoute(path: '/@:username', pageBuilder: _page(_artist)),
          GoRoute(path: '/artists/:username', pageBuilder: _page(_artist)),
          GoRoute(path: '/following', pageBuilder: _page((_) => const MembersOnly(child: FollowingPage()))),
          GoRoute(path: '/saved', pageBuilder: _page((_) => const MembersOnly(child: SavedPage()))),
          GoRoute(path: '/notifications', pageBuilder: _page((_) => const MembersOnly(child: NotificationsPage()))),
          GoRoute(path: '/settings', pageBuilder: _page((_) => const MembersOnly(child: SettingsPage()))),
          for (final path in _coming) GoRoute(path: path, pageBuilder: _page((_) => const ComingPage())),
          GoRoute(path: '/:rest(.*)', pageBuilder: _page((_) => const MissingPage())),
        ],
      ),
    ],
  );
  void note() => ref.read(herePathProvider.notifier).set(router.state.uri.path);
  // After the frame: the address changes while pages are being built.
  void listen() => WidgetsBinding.instance.addPostFrameCallback((_) => ref.mounted ? note() : null);
  router.routerDelegate.addListener(listen);
  ref.onDispose(() {
    router.routerDelegate.removeListener(listen);
    router.dispose();
  });
  return router;
});

Widget _artist(GoRouterState s) => ArtistPage(s.pathParameters['username']!, key: ValueKey(s.pathParameters['username']));

/// iPhones slide, so a page can be swiped away; everywhere else a page rises in as on the website.
GoRouterPageBuilder _page(Widget Function(GoRouterState) build) => (context, state) {
      final child = build(state);
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) return CupertinoPage(key: state.pageKey, child: ColoredBox(color: context.c.page, child: child));
      return CustomTransitionPage(
        key: state.pageKey,
        transitionDuration: const Duration(milliseconds: 420),
        reverseTransitionDuration: const Duration(milliseconds: 200),
        child: child,
        transitionsBuilder: (_, animation, covered, child) {
          final rise = CurvedAnimation(parent: animation, curve: Curves.easeOutCubic);
          // Pages are see-through, so the one below has to be gone before the next is there.
          return FadeTransition(
            opacity: ReverseAnimation(CurvedAnimation(parent: covered, curve: const Interval(0, 0.2))),
            child: FadeTransition(opacity: rise, child: SlideTransition(position: Tween(begin: const Offset(0, 0.012), end: Offset.zero).animate(rise), child: child)),
          );
        },
      );
    };
