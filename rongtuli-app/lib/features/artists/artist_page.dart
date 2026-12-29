import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api_error.dart';
import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/masonry.dart';
import '../reports/report_button.dart';
import 'artist_header.dart';
import 'commissions_card.dart';
import 'data.dart';
import 'review_list.dart';

enum _Tab { works, sale, commissions, reviews, about }

class ArtistPage extends ConsumerStatefulWidget {
  const ArtistPage(this.username, {super.key});
  final String username;

  @override
  ConsumerState<ArtistPage> createState() => _ArtistPageState();
}

class _ArtistPageState extends ConsumerState<ArtistPage> {
  _Tab _tab = _Tab.works;

  @override
  Widget build(BuildContext context) {
    final provider = profileProvider(widget.username);
    final profile = ref.watch(provider);
    if (!profile.hasValue) {
      return PageBody.of(
        flush: !profile.hasError,
        child: Loaded(profile, loader: const Skeleton(Shape.profile), builder: (_) => const SizedBox(), retry: () => ref.invalidate(provider), error: (e) => e is ApiError && e.status == 404 ? Empty(title: 'Artist not found', action: Button('Explore art', onTap: () => context.open('/explore'))) : Empty(title: "This didn't load", body: '$e', action: Button('Try again', onTap: () => ref.invalidate(provider)))),
      );
    }
    final p = profile.requireValue;
    final aside = _aside(context, p);
    final laptop = context.isLaptop;
    return Title(
      title: '${p.displayName} (@${p.username}) · Tulio',
      color: context.c.main,
      child: PageBody(
        flush: true,
        onRefresh: () => ref.refresh(provider.future),
        slivers: [
          SliverToBoxAdapter(child: ArtistHeader(p)),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.only(top: 24),
              child: Tabs(value: _tab, onChanged: (t) => setState(() => _tab = t), tabs: [
                const TabItem(_Tab.works, 'Works', TIcons.images),
                const TabItem(_Tab.sale, 'For sale', TIcons.tag),
                const TabItem(_Tab.commissions, 'Commissions', TIcons.brush),
                TabItem(_Tab.reviews, 'Reviews', TIcons.star, count: p.reviewCount),
                const TabItem(_Tab.about, 'About', TIcons.user),
              ]),
            ),
          ),
          if (laptop)
            SliverCrossAxisGroup(slivers: [
              SliverConstrainedCrossAxis(maxExtent: 304, sliver: SliverPadding(padding: const EdgeInsets.only(right: 24), sliver: SliverToBoxAdapter(child: aside))),
              SliverCrossAxisExpanded(flex: 1, sliver: SliverMainAxisGroup(slivers: _content(context, p))),
            ])
          else ...[
            ..._content(context, p),
            SliverToBoxAdapter(child: Padding(padding: const EdgeInsets.only(top: 24), child: aside)),
          ],
        ],
      ),
    );
  }

  List<Widget> _content(BuildContext context, Profile p) {
    Widget one(Widget child) => SliverToBoxAdapter(child: child);
    switch (_tab) {
      case _Tab.commissions:
        return [one(_HowCommissionsWork(p))];
      case _Tab.reviews:
        return [one(ReviewList(username: p.username, limit: 50))];
      case _Tab.about:
        return [one(_About(p))];
      case _Tab.works || _Tab.sale:
        final provider = profileWorksProvider((username: p.username, tab: _tab == _Tab.sale ? 'for-sale' : 'works'));
        final works = ref.watch(provider);
        if (!works.hasValue) return [one(Loaded(works, loader: const Skeleton(Shape.cards), builder: (_) => const SizedBox(), retry: () => ref.invalidate(provider)))];
        final items = works.requireValue.items;
        if (items.isEmpty) return [one(Empty(title: _tab == _Tab.sale ? 'Nothing for sale right now' : 'No work posted yet'))];
        return [Masonry(items: items, showArtist: false, priceOnImage: true), LoadMore(list: works.value, onMore: ref.read(provider.notifier).loadMore)];
    }
  }

  Widget _aside(BuildContext context, Profile p) => Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
        CommissionsCard(p),
        if (p.reviewCount > 0)
          TulioCard(
            padding: const EdgeInsets.all(20),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('Recent reviews', style: context.text(16, weight: 700)), ReviewList(username: p.username, limit: 3, compact: true)]),
          ),
        if (!p.isMe) Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: ReportButton(ReportTarget.user, p.id, label: 'Report this account')),
      ]);
}

class _HowCommissionsWork extends StatelessWidget {
  const _HowCommissionsWork(this.p);
  final Profile p;

  @override
  Widget build(BuildContext context) {
    final steps = [
      "You send a brief, references and how you'll use the piece.",
      '${firstName(p.displayName)} replies within ${p.replyDays} days with a final quote.',
      'You accept the quote and pay. Tulio holds the money.',
      'You review a sketch: two rounds of changes are included.',
      'You confirm the finished piece: the artist is paid and you get the full-resolution file.',
    ];
    return TulioCard(
      padding: const EdgeInsets.all(20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 6, children: [
        Text('How commissions work', style: context.title(context.isWide ? 22 : 18)),
        for (final (i, step) in steps.indexed)
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [Text('${i + 1}.', style: context.text(14, colour: context.c.ink2)), Expanded(child: Text(step, style: context.text(14, colour: context.c.ink2)))]),
        TextLink('Cancellation and refund rules', onTap: () => context.open('/legal/commissions')),
      ]),
    );
  }
}

class _About extends StatelessWidget {
  const _About(this.p);
  final Profile p;

  @override
  Widget build(BuildContext context) => TulioCard(
        padding: const EdgeInsets.all(20),
        child: SizedBox(
          width: double.infinity,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
            Text((p.bio?.isEmpty ?? true) ? 'No bio yet.' : p.bio!, style: context.text(14, colour: context.c.ink2)),
            if (p.location != null) Text('Based in ${p.location}', style: context.text(14, colour: context.c.muted)),
            Text('Member since ${dateText(p.joinedAt)}', style: context.text(14, colour: context.c.muted)),
          ]),
        ),
      );
}
