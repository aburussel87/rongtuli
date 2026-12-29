import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/theme/theme.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

class ReviewList extends ConsumerWidget {
  const ReviewList({super.key, required this.username, required this.limit, this.compact = false});
  final String username;
  final int limit;
  final bool compact;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = reviewsProvider((username: username, limit: limit));
    return Loaded(
      ref.watch(provider),
      loader: const Skeleton(Shape.lines, label: 'Loading reviews'),
      retry: () => ref.invalidate(provider),
      builder: (reviews) {
        if (reviews.isEmpty) return compact ? const SizedBox.shrink() : const Empty(title: 'No reviews yet', body: 'Reviews appear after orders and commissions are completed.');
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: compact ? 0 : 12, children: [
          for (final (i, r) in reviews.indexed)
            if (compact)
              Container(
                padding: const EdgeInsets.symmetric(vertical: 12),
                decoration: i == 0 ? null : BoxDecoration(border: Border(top: BorderSide(color: context.c.line))),
                child: _review(context, r),
              )
            else
              TulioCard(padding: const EdgeInsets.all(16), child: _review(context, r)),
        ]);
      },
    );
  }

  Widget _review(BuildContext context, Review r) => Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 3, children: [
        Text('${r.author == null ? 'Former member' : shortName(r.author!)} · ${r.kind}', style: context.text(14, weight: 700)),
        if (!compact) Stars(r.rating),
        Text(r.body, style: context.text(14, colour: context.c.ink2)),
      ]);
}
