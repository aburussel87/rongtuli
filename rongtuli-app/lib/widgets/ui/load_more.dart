import 'package:material_ui/material_ui.dart';

import '../../core/data/paged.dart';
import '../loader/loader.dart';
import 'button.dart';

/// Put after an endless list, in a page's slivers: loads the next page by itself as the reader gets
/// near the end.
class LoadMore extends StatelessWidget {
  const LoadMore({super.key, required this.list, required this.onMore});
  final Paged<Object?>? list;
  final VoidCallback onMore;

  @override
  Widget build(BuildContext context) => SliverLayoutBuilder(
        builder: (context, constraints) {
          final list = this.list;
          if (list == null || !list.hasMore) return const SliverToBoxAdapter();
          // The page keeps this far ahead of the screen ready: see PageBody.
          if (!list.loadingMore && !list.failed && constraints.remainingCacheExtent > 0) {
            WidgetsBinding.instance.addPostFrameCallback((_) => onMore());
          }
          return SliverToBoxAdapter(
            child: SizedBox(
              height: 96,
              child: Center(child: list.failed ? Button("Couldn't load more. Try again", kind: Btn.soft, onTap: onMore) : const Loader(small: true, label: 'Loading more')),
            ),
          );
        },
      );
}
