import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/live/topics.dart';
import '../../core/money.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/models.dart';
import '../studio/data.dart';
import 'data.dart';

/// After a plan ends: which artworks stay visible and for sale. Chosen once, until the artist pays again.
/// A part of a page's slivers.
class KeepWorks extends ConsumerStatefulWidget {
  const KeepWorks(this.plan, {super.key});
  final Plan plan;

  @override
  ConsumerState<KeepWorks> createState() => _KeepWorksState();
}

class _KeepWorksState extends ConsumerState<KeepWorks> {
  Set<String>? _picked;
  int get _max => widget.plan.freeArtworks;

  void _toggle(Set<String> picked, String id) {
    if (!picked.contains(id) && picked.length >= _max) return ref.read(toastsProvider.notifier).bad('You can keep $_max. Take one out first.');
    setState(() => _picked = picked.contains(id) ? ({...picked}..remove(id)) : {...picked, id});
  }

  void _keep(Set<String> picked, List<ArtworkCard> works) {
    final (api, toasts) = (ref.read(apiProvider), ref.read(toastsProvider.notifier));
    final topics = [for (final name in const ['plan', 'artworks']) ref.read(topicProvider(name).notifier)];
    final titles = [for (final a in works) if (picked.contains(a.id)) '• ${a.title}'].join('\n');
    ask(
      context,
      title: 'Keep these $_max artworks?',
      body: '$titles\n\nYou can’t change this until you pay for the artist plan. Paying brings all your artworks back.',
      no: 'Go back',
      yes: 'Keep them',
      run: (_) async {
        await api.post<Json>('/plan/keep', {'artworkIds': [...picked]});
        for (final topic in topics) {
          topic.changed();
        }
        toasts.good('Done. These $_max artworks stay visible.');
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final provider = myArtworksProvider('PUBLISHED');
    final list = ref.watch(provider);
    if (!list.hasValue) return SliverToBoxAdapter(child: Loaded<Paged<ArtworkCard>>(list, loader: const Skeleton(Shape.panel), retry: () => ref.invalidate(provider), builder: (_) => const SizedBox()));
    final works = list.requireValue.items;
    // The ones shown now are the starting point.
    final shown = {for (final a in works) if (!a.hiddenByPlan) a.id};
    final picked = _picked ?? (shown.length <= _max ? shown : <String>{});
    final columns = context.isLaptop ? 5 : (context.isWide ? 3 : 2);
    return SliverMainAxisGroup(slivers: [
      SliverToBoxAdapter(
        child: Stacked(gap: 6, [
          Text('Choose the $_max artworks that stay', style: context.title(20)),
          Prose('You are on the free plan, which shows $_max artworks. They stay in the feed and for sale; the others are hidden, not deleted. Until you choose, your newest $_max are shown. **You can choose once**, until you pay for the plan again.', colour: c.ink2),
        ]),
      ),
      // Stays in sight while scrolling through many works.
      PinnedHeaderSliver(
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 12),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), boxShadow: c.popShadow(), border: Border.all(color: c.line)),
          child: Row(children: [
            Expanded(child: Semantics(liveRegion: true, child: Text('${picked.length} of $_max chosen', style: context.text(14, weight: 600)))),
            Button('Keep these $_max', onTap: picked.length == _max ? () => _keep(picked, works) : null),
          ]),
        ),
      ),
      SliverGrid.builder(
        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: columns, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: 0.78),
        itemCount: works.length,
        itemBuilder: (context, i) => _tile(context, works[i], picked),
      ),
      LoadMore(list: list.value, onMore: ref.read(provider.notifier).loadMore),
      const SliverToBoxAdapter(child: SizedBox(height: 24)),
    ]);
  }

  Widget _tile(BuildContext context, ArtworkCard a, Set<String> picked) {
    final c = context.c;
    final on = picked.contains(a.id);
    return Opacity(
      opacity: on || picked.length < _max ? 1 : 0.6,
      child: Tap(
        label: a.title,
        selected: on,
        radius: 16,
        onTap: () => _toggle(picked, a.id),
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
          foregroundDecoration: on ? BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: c.main, width: 3)) : null,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Expanded(
              child: Stack(fit: StackFit.expand, children: [
                if (a.image != null) Picture(a.image!.url),
                if (on)
                  Positioned(
                    right: 8,
                    top: 8,
                    child: Container(width: 28, height: 28, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: c.main), child: const Ico(TIcons.check, size: 16, colour: Colors.white)),
                  ),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.all(8),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(a.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 700)),
                Text('${a.priceFromCents == null ? a.badge : money(a.priceFromCents)} · ♥︎ ${a.likeCount}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}
