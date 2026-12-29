import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artists/artist_link.dart';
import '../artists/data.dart';
import '../artists/follow_button.dart';
import '../artworks/data.dart';

/// Beside the feed on wide screens.
class RightRail extends ConsumerWidget {
  const RightRail({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final suggestions = ref.watch(suggestionsProvider);
    final trending = ref.watch(trendingProvider);
    final artists = suggestions.value ?? const [];
    final works = trending.value ?? const [];
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(vertical: 24),
      child: Column(spacing: 16, children: [
        if ((suggestions.isLoading && !suggestions.hasValue) || (trending.isLoading && !trending.hasValue)) const Skeleton(Shape.panel, label: 'Loading suggestions'),
        if (artists.isNotEmpty)
          TulioCard(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
              Text('Artists to follow', style: context.text(14, weight: 700)),
              for (final a in artists)
                Row(spacing: 12, children: [
                  Expanded(child: ArtistLink(username: a.username, name: a.displayName, avatarUrl: a.avatarUrl, note: a.location ?? '@${a.username}', size: 34, gap: 10)),
                  FollowButton(username: a.username, following: a.isFollowing),
                ]),
            ]),
          ),
        if (works.isNotEmpty)
          TulioCard(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
              Text('Trending this week', style: context.text(14, weight: 700)),
              GridView.count(
                crossAxisCount: 3,
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                shrinkWrap: true,
                padding: EdgeInsets.zero,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  for (final a in works.take(6))
                    Tap(
                      label: a.title,
                      onTap: () => context.open('/art/${a.slug}'),
                      child: ClipRRect(borderRadius: BorderRadius.circular(12), child: ColoredBox(color: context.c.surface2, child: a.image == null ? null : Picture(a.image!.url))),
                    ),
                ],
              ),
              TextLink('Browse all of Explore', size: 12, onTap: () => context.open('/explore')),
            ]),
          ),
      ]),
    );
  }
}
