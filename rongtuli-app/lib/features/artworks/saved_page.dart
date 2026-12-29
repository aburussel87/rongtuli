import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';
import 'masonry.dart';

class SavedPage extends ConsumerWidget {
  const SavedPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final saved = ref.watch(savedProvider);
    return PageBody(onRefresh: () => ref.refresh(savedProvider.future), slivers: [
      const SliverToBoxAdapter(child: PageHeader(title: 'Saved', note: 'Art you bookmarked.')),
      if (!saved.hasValue)
        SliverToBoxAdapter(child: Loaded(saved, loader: const Skeleton(Shape.cards), builder: (_) => const SizedBox(), retry: () => ref.invalidate(savedProvider)))
      else if (saved.requireValue.items.isEmpty)
        SliverToBoxAdapter(child: Empty(title: 'Nothing saved yet', body: 'Tap the bookmark on any artwork to keep it here.', action: Button('Explore art', onTap: () => context.open('/explore'))))
      else
        Masonry(items: saved.requireValue.items, priceOnImage: true),
      LoadMore(list: saved.value, onMore: ref.read(savedProvider.notifier).loadMore),
    ]);
  }
}
