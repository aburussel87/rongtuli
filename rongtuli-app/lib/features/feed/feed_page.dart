import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../promotions/placements.dart';
import '../promotions/promoted_card.dart';
import 'data.dart';
import 'feed_post.dart';
import 'open_for_commissions.dart';
import 'right_rail.dart';
import 'visit.dart';
import 'welcome_banner.dart';

class FeedPage extends ConsumerStatefulWidget {
  const FeedPage({super.key});

  @override
  ConsumerState<FeedPage> createState() => _FeedPageState();
}

class _FeedPageState extends ConsumerState<FeedPage> {
  /// A paid placement after the 2nd, 7th and 12th post.
  static const _firstAd = 1, _adEvery = 5;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => mounted ? ref.read(visitProvider.notifier).renew() : null);
  }

  Future<void> _refresh() {
    ref.read(visitProvider.notifier).renew(now: true);
    return ref.read(feedProvider.future);
  }

  @override
  Widget build(BuildContext context) {
    final me = ref.watch(meProvider);
    final signedOut = ref.watch(sessionProvider.select((s) => s.hasValue && s.value == null));
    final feed = ref.watch(feedProvider);
    final posts = feed.value?.items ?? const [];
    final promoted = ref.watch(placementsProvider((placement: 'feed', q: null, category: null))).value ?? const [];

    Widget post(int i) {
      final after = i - _firstAd;
      final ad = after >= 0 && after % _adEvery == 0 ? promoted.elementAtOrNull(after ~/ _adEvery) : null;
      return Padding(
        padding: const EdgeInsets.only(bottom: 20),
        child: Column(spacing: 20, children: [FeedPost(posts[i], key: ValueKey(posts[i].id)), if (ad != null) PromotedCard(ad, wide: true)]),
      );
    }

    final page = PageBody(
      boxed: false,
      onRefresh: _refresh,
      slivers: [
        SliverList.list(children: [
          if (signedOut) const _Spaced(WelcomeBanner()),
          const OpenForCommissions(),
          if (me != null && feed.value?.first['followsAnyone'] == false && posts.isNotEmpty)
            _Spaced(Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(color: context.c.primarySoft, borderRadius: BorderRadius.circular(16)),
              child: Text('Follow artists and like the art you enjoy. Your feed learns from it and shows you more of the same.', style: context.text(14, colour: context.c.ink2)),
            )),
          if (!feed.hasValue)
            Loaded(feed, loader: const Skeleton(Shape.posts), builder: (_) => const SizedBox(), retry: () => ref.invalidate(feedProvider))
          else if (posts.isEmpty)
            Empty(title: 'Nothing here yet', body: 'New work from artists you follow shows up here.', action: Button('Explore art', onTap: () => context.open('/explore'))),
        ]),
        SliverList.builder(itemCount: posts.length, itemBuilder: (_, i) => post(i)),
        LoadMore(list: feed.value, onMore: ref.read(feedProvider.notifier).loadMore),
      ],
    );
    if (!context.hasRail) return Center(child: ConstrainedBox(constraints: BoxConstraints(maxWidth: context.isLaptop ? 680 : 728), child: page));
    return LayoutBuilder(
      builder: (_, box) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(width: math.min(context.px(680), box.maxWidth - 24 - context.px(300)), child: page),
        const SizedBox(width: 24),
        const Expanded(child: RightRail()),
      ]),
    );
  }
}

class _Spaced extends StatelessWidget {
  const _Spaced(this.child);
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(padding: const EdgeInsets.only(bottom: 20), child: child);
}
