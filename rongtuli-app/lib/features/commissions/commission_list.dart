import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

/// The slivers of a list of commissions: those I asked for, or with `making` those asked of me.
List<Widget> commissionSlivers(BuildContext context, WidgetRef ref, {required bool making, required String group, required ValueChanged<String> onGroup}) {
  final provider = commissionsProvider((making: making, group: group));
  final list = ref.watch(provider);
  final items = list.value?.items ?? const <Commission>[];
  return [
    SliverToBoxAdapter(
      child: Tabs<String>(
        tabs: [
          const TabItem('active', 'In progress', TIcons.brush),
          TabItem('requests', making ? 'New requests' : 'Waiting for a quote', TIcons.clock),
          const TabItem('done', 'Finished', TIcons.check),
        ],
        value: group,
        onChanged: onGroup,
      ),
    ),
    if (items.isEmpty)
      SliverToBoxAdapter(
        child: Loaded(
          list,
          loader: const Skeleton(Shape.rows),
          retry: () => ref.invalidate(provider),
          builder: (_) => Empty(
            title: 'Nothing here yet',
            body: making ? 'Requests from buyers will appear here.' : 'Find an artist you love and ask them to make something just for you.',
            action: making ? null : Button('Find artists open for commissions', onTap: () => context.open('/explore?commissionsOpen=true')),
          ),
        ),
      )
    else
      SliverList.separated(itemCount: items.length, separatorBuilder: (_, _) => const SizedBox(height: 12), itemBuilder: (context, i) => _Row(items[i], making: making)),
    LoadMore(list: list.value, onMore: ref.read(provider.notifier).loadMore),
  ];
}

class _Row extends StatelessWidget {
  const _Row(this.job, {required this.making});
  final Commission job;
  final bool making;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final wide = context.isWide;
    final other = making ? job.buyer : job.artist;
    final pill = commissionPill(job, making: making);
    return Tap(
      label: 'Commission ${job.number}: ${job.title}',
      radius: cardRadius,
      onTap: () => context.open('/commissions/${job.id}'),
      child: TulioCard(
        padding: const EdgeInsets.all(16),
        child: Row(spacing: 16, children: [
          if (other != null) Avatar(name: other.displayName, username: other.username, url: other.avatarUrl, size: 44),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(job.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
              Text('${making ? 'for' : 'by'} ${other?.displayName ?? 'Deleted account'} · #${job.number} · ${dateText(job.createdAt)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.muted)),
              if (!wide) Padding(padding: const EdgeInsets.only(top: 6), child: pill),
            ]),
          ),
          if (wide) ...[
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Text(money(job.priceCents), style: context.text(16, weight: 700)),
              if (job.dueDate != null) Text('Due ${dateText(job.dueDate)}', style: context.text(12, colour: c.muted)),
            ]),
            pill,
          ],
        ]),
      ),
    );
  }
}
