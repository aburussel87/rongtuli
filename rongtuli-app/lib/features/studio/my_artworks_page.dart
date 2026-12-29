import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/small_picture.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/models.dart';
import 'data.dart';
import 'studio_body.dart';

/// All my works, with their state and what I can do with them.
class MyArtworksPage extends ConsumerStatefulWidget {
  const MyArtworksPage({super.key});

  @override
  ConsumerState<MyArtworksPage> createState() => _MyArtworksPageState();
}

class _MyArtworksPageState extends ConsumerState<MyArtworksPage> with Acting {
  static const _changes = ['artworks', 'plan'];
  String _status = '';

  void _set(ArtworkCard a, bool public) =>
      act(what: a.id, changes: _changes, () async {
        final now = await ref.read(apiProvider).post<Json>('/artworks/${a.id}/${public ? 'publish' : 'unpublish'}');
        ref.read(toastsProvider.notifier).good(public ? publishedText(now['status'] as String) : 'Moved to drafts');
      });

  void _delete(ArtworkCard a) => ask(
        context,
        title: 'Delete this artwork?',
        body: '“${a.title}” will be removed from your profile and the shop. Past orders keep their records. This can’t be undone.',
        no: 'Keep it',
        yes: 'Delete',
        kind: Btn.danger,
        run: (_) => act(what: a.id, done: 'Deleted', changes: _changes, () => ref.read(apiProvider).delete<Object?>('/artworks/${a.id}')),
      );

  @override
  Widget build(BuildContext context) {
    final provider = myArtworksProvider(_status);
    final list = ref.watch(provider);
    final works = list.value?.items ?? const <ArtworkCard>[];
    final columns = context.hasRail ? 3 : (context.isWide ? 2 : 1);
    return StudioBody(
      title: 'Artworks',
      onRefresh: () => ref.refresh(provider.future),
      slivers: [
        SliverToBoxAdapter(
          child: Tabs<String>(
            tabs: const [TabItem('', 'All', TIcons.images), TabItem('PUBLISHED', 'Published', TIcons.eye), TabItem('PENDING', 'Being checked', TIcons.clock), TabItem('DRAFT', 'Drafts', TIcons.pencil), TabItem('REMOVED', 'Removed', TIcons.trash)],
            value: _status,
            onChanged: (v) => setState(() => _status = v),
          ),
        ),
        if (works.isEmpty)
          SliverToBoxAdapter(
            child: Loaded(list,
                loader: const Skeleton(Shape.tiles),
                retry: () => ref.invalidate(provider), builder: (_) => Empty(title: 'Nothing here yet', body: 'Upload your work to share it and sell it.', action: Button('Upload art', onTap: () => context.open('/upload')))),
          )
        else
          SliverList.separated(
            itemCount: (works.length / columns).ceil(),
            separatorBuilder: (_, _) => const SizedBox(height: 12),
            itemBuilder: (context, row) => IntrinsicHeight(
              child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 12, children: [
                for (var i = row * columns; i < (row + 1) * columns; i++) Expanded(child: i < works.length ? _work(context, works[i]) : const SizedBox()),
              ]),
            ),
          ),
        LoadMore(list: list.value, onMore: ref.read(provider.notifier).loadMore),
      ],
    );
  }

  Widget _work(BuildContext context, ArtworkCard a) {
    final c = context.c;
    final hidden = a.public && a.hiddenByPlan;
    final pill = Pill(
      a.stateLabel,
      tone: switch (a.stateLabel) { 'Published' => Tone.good, 'Being checked' => Tone.warn, 'Draft' => Tone.muted, _ => Tone.bad },
    );
    void open() => context.open('/art/${a.slug}');
    return TulioCard(
      padding: const EdgeInsets.all(12),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
        Tap(label: 'See ${a.title}', radius: 16, onTap: open, child: SmallPicture(a.image?.url, size: 96)),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 2, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
              Expanded(child: Tap(onTap: open, child: Text(a.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)))),
              pill,
            ]),
            Text('${a.priceFromCents == null ? 'Not for sale' : 'From ${money(a.priceFromCents)}'} · ♥︎ ${a.likeCount}${a.publishedAt == null ? '' : ' · ${dateText(a.publishedAt)}'}',
                maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
            if (a.declined) Text(a.reviewNote!, style: context.text(12, colour: c.badText)),
            if (hidden) TextLink('Not in your free plan. Pay to show it.', size: 12, colour: c.badText, onTap: () => context.open('/studio/plan')),
            const SizedBox(height: 4),
            Wrap(spacing: 4, runSpacing: 4, children: [
              if (a.status != 'REMOVED') Button('Edit', small: true, kind: Btn.soft, onTap: () => context.push('/upload?edit=${a.id}')),
              if (a.status == 'DRAFT') Button('Publish', small: true, busy: doing(a.id), onTap: () => _set(a, true)),
              if (a.public || a.waiting) Button(a.waiting ? 'Take back' : 'Unpublish', small: true, kind: Btn.ghost, busy: doing(a.id), onTap: () => _set(a, false)),
              if (a.canPromote) Button('Promote', small: true, onTap: () => context.go('/studio/promote?artwork=${a.id}')),
              Button('Delete', small: true, kind: Btn.ghost, colour: c.badText, onTap: () => _delete(a)),
            ]),
          ]),
        ),
      ]),
    );
  }
}
