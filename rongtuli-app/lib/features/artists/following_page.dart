import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'artist_link.dart';
import 'data.dart';
import 'follow_button.dart';

class FollowingPage extends ConsumerWidget {
  const FollowingPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final following = ref.watch(followingProvider);
    return PageBody(onRefresh: () => ref.refresh(followingProvider.future), slivers: [
      const SliverToBoxAdapter(child: PageHeader(title: 'Following', note: 'Artists you follow. Their new work shows up in your feed.')),
      if (!following.hasValue)
        SliverToBoxAdapter(child: Loaded(following, loader: const Skeleton(Shape.tiles), builder: (_) => const SizedBox(), retry: () => ref.invalidate(followingProvider)))
      else if (following.requireValue.isEmpty)
        SliverToBoxAdapter(
            child: Empty(title: "You're not following anyone yet", body: 'Follow artists to see their new work in your feed.', action: Button('Find artists', onTap: () => context.open('/explore'))))
      else
        SliverGrid.builder(
          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 440, mainAxisExtent: 100, crossAxisSpacing: 12, mainAxisSpacing: 12),
          itemCount: following.requireValue.length,
          itemBuilder: (context, i) {
            final a = following.requireValue[i];
            return TulioCard(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(spacing: 12, children: [
                Expanded(
                  child: ArtistLink(
                    username: a.username,
                    name: a.displayName,
                    avatarUrl: a.avatarUrl,
                    note: '@${a.username}${a.location == null ? '' : ' · ${a.location}'}',
                    size: 48,
                    nameSize: 16,
                    extra: a.commissionsOpen ? Text('Open for commissions', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, weight: 600, colour: context.c.goodText)) : null,
                  ),
                ),
                FollowButton(key: ValueKey(a.id), username: a.username, following: true),
              ]),
            );
          },
        ),
    ]);
  }
}
