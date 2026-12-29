import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artists/data.dart';

class OpenForCommissions extends ConsumerWidget {
  const OpenForCommissions({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final artists = ref.watch(openArtistsProvider);
    if (artists.isLoading && !artists.hasValue) return const Padding(padding: EdgeInsets.only(bottom: 20), child: Skeleton(Shape.artists, label: 'Loading artists'));
    final list = artists.value ?? const [];
    if (list.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: TulioCard(
        padding: const EdgeInsets.symmetric(vertical: 16),
        child: Column(spacing: 12, children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('Open for commissions', style: context.text(14, weight: 700)),
              TextLink('See all', size: 12, onTap: () => context.open('/explore?commissionsOpen=true')),
            ]),
          ),
          SizedBox(
            height: 86,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 20),
              itemCount: list.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (context, i) => Tap(
                label: list[i].displayName,
                onTap: () => context.open('/@${list[i].username}'),
                builder: (context, hover, child) => AnimatedSlide(offset: Offset(0, hover ? -0.05 : 0), duration: const Duration(milliseconds: 300), child: child),
                child: SizedBox(
                  width: 66,
                  child: Column(spacing: 6, children: [
                    Avatar(name: list[i].displayName, username: list[i].username, url: list[i].avatarUrl, size: 56, ring: true),
                    Text(shortName(list[i].displayName), maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(11, colour: context.c.muted, height: 1.3)),
                  ]),
                ),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}
