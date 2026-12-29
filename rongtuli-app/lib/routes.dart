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
import 'features/cart/cart_page.dart';
import 'features/checkout/checkout_page.dart';
import 'features/checkout/checkout_success_page.dart';
import 'features/commissions/commission_page.dart';
import 'features/commissions/commissions_page.dart';
import 'features/commissions/request_page.dart';
import 'features/disputes/dispute_page.dart';
import 'features/explore/explore_page.dart';
import 'features/feed/feed_page.dart';
import 'features/jobs/job_form_page.dart';
import 'features/jobs/job_page.dart';
import 'features/jobs/jobs_page.dart';
import 'features/messages/messages_page.dart';
import 'features/notifications/notifications_page.dart';
import 'features/orders/order_page.dart';
import 'features/orders/orders_page.dart';
import 'features/learn/learn_page.dart';
import 'features/legal/legal_page.dart';
import 'features/pages/about_page.dart';
import 'features/pages/help_page.dart';
import 'features/pages/missing_page.dart';
import 'features/plan/plan_page.dart';
import 'features/pricing/pricing_page.dart';
import 'features/promotions/promote_page.dart';
import 'features/receipts/receipt_page.dart';
import 'features/receipts/receipts_page.dart';
import 'features/settings/settings_page.dart';
import 'features/studio/dashboard_page.dart';
import 'features/studio/my_artworks_page.dart';
import 'features/studio/payouts_page.dart';
import 'features/studio/sales_page.dart';
import 'features/studio/studio_commissions_page.dart';
import 'features/upload/sent/sent_page.dart';
import 'features/upload/upload_page.dart';
import 'layout/site_shell.dart';

/// The same addresses as on the website, so any link opens in both.
final routerProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    routes: [
      GoRoute(path: '/login', pageBuilder: _page((_) => const SignInPage(key: ValueKey('login'), joining: false))),
      GoRoute(path: '/signup', pageBuilder: _page((_) => const SignInPage(key: ValueKey('signup'), joining: true))),
      GoRoute(path: '/welcome', pageBuilder: _page((_) => const WelcomePage())),
      GoRoute(path: '/checkout', pageBuilder: _page((s) => MembersOnly(child: CheckoutPage(listing: s.uri.queryParameters['listing'])))),
      GoRoute(path: '/checkout/success', pageBuilder: _page((s) => MembersOnly(child: CheckoutSuccessPage(s.uri.queryParameters['orders'] ?? '')))),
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
          GoRoute(path: '/messages', pageBuilder: _page((_) => const MembersOnly(child: MessagesPage()), key: _chats)),
          GoRoute(path: '/messages/:id', pageBuilder: _page((s) => MembersOnly(child: MessagesPage(open: s.pathParameters['id'])), key: _chats)),
          GoRoute(path: '/cart', pageBuilder: _page((_) => const MembersOnly(child: CartPage()))),
          GoRoute(path: '/orders', pageBuilder: _page((_) => const MembersOnly(child: OrdersPage()))),
          GoRoute(path: '/orders/:id', pageBuilder: _page((s) => MembersOnly(child: OrderPage(s.pathParameters['id']!, selling: false)))),
          GoRoute(path: '/studio', pageBuilder: _page((_) => const MembersOnly(child: DashboardPage()))),
          GoRoute(path: '/studio/orders', pageBuilder: _page((_) => const MembersOnly(child: SalesPage()))),
          GoRoute(path: '/studio/artworks', pageBuilder: _page((_) => const MembersOnly(child: MyArtworksPage()))),
          GoRoute(path: '/studio/commissions', pageBuilder: _page((_) => const MembersOnly(child: StudioCommissionsPage()))),
          GoRoute(path: '/studio/payouts', pageBuilder: _page((_) => const MembersOnly(child: PayoutsPage()))),
          GoRoute(path: '/studio/promote', pageBuilder: _page((_) => const MembersOnly(child: PromotePage()))),
          GoRoute(path: '/studio/plan', pageBuilder: _page((_) => const MembersOnly(child: PlanPage()))),
          GoRoute(path: '/studio/orders/:id', pageBuilder: _page((s) => MembersOnly(child: OrderPage(s.pathParameters['id']!, selling: true)))),
          GoRoute(path: '/disputes/:id', pageBuilder: _page((s) => MembersOnly(child: DisputePage(s.pathParameters['id']!)))),
          GoRoute(path: '/commissions', pageBuilder: _page((_) => const MembersOnly(child: CommissionsPage()))),
          GoRoute(path: '/commissions/:id', pageBuilder: _page((s) => MembersOnly(child: CommissionPage(s.pathParameters['id']!, key: ValueKey(s.pathParameters['id']))))),
          GoRoute(path: '/commission/:username', pageBuilder: _page((s) => MembersOnly(child: CommissionRequestPage(s.pathParameters['username']!)))),
          GoRoute(path: '/jobs', pageBuilder: _page((_) => const JobsPage())),
          GoRoute(path: '/jobs/new', pageBuilder: _page((_) => const MembersOnly(child: JobFormPage()))),
          GoRoute(path: '/jobs/:id', pageBuilder: _page((s) => JobPage(s.pathParameters['id']!, key: ValueKey(s.pathParameters['id'])))),
          GoRoute(path: '/upload', pageBuilder: _page(_upload)),
          GoRoute(path: '/upload/sent/:slug', pageBuilder: _page((s) => MembersOnly(child: SentPage(s.pathParameters['slug']!, key: ValueKey(s.pathParameters['slug']))))),
          GoRoute(path: '/pricing', pageBuilder: _page((_) => const PricingPage())),
          GoRoute(path: '/about', pageBuilder: _page((_) => const AboutPage())),
          GoRoute(path: '/help', pageBuilder: _page((_) => const HelpPage())),
          GoRoute(path: '/receipts', pageBuilder: _page((_) => const MembersOnly(child: ReceiptsPage()))),
          GoRoute(path: '/receipts/:kind/:id', pageBuilder: _page((s) => MembersOnly(child: ReceiptPage(s.pathParameters['kind']!, s.pathParameters['id']!, key: ValueKey(s.pathParameters['id']))))),
          GoRoute(path: '/learn/:slug', pageBuilder: _page((s) => LearnPage(s.pathParameters['slug']!, key: ValueKey(s.pathParameters['slug'])))),
          GoRoute(path: '/legal/:slug', pageBuilder: _page((s) => LegalPage(s.pathParameters['slug']!, key: ValueKey(s.pathParameters['slug'])))),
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

/// Beside the list of chats, going from one to the next changes the page in place. One that was put on top
/// of another page (phones) is a page of its own.
LocalKey _chats(GoRouterState s) => s.pageKey.value.startsWith('/messages') ? const ValueKey('messages') : s.pageKey;

/// iPhones slide, so a page can be swiped away; everywhere else a page rises in as on the website.
GoRouterPageBuilder _page(Widget Function(GoRouterState) build, {LocalKey Function(GoRouterState)? key}) => (context, state) {
      final pageKey = key?.call(state) ?? state.pageKey;
      final child = build(state);
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) return CupertinoPage(key: pageKey, child: ColoredBox(color: context.c.page, child: child));
      return CustomTransitionPage(
        key: pageKey,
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

Widget _upload(GoRouterState s) {
  final edit = s.uri.queryParameters['edit'];
  return MembersOnly(child: UploadPage(key: ValueKey(edit), edit: edit));
}
