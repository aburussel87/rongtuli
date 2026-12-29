import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api_error.dart';
import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/nav_links.dart';
import '../../layout/page_body.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../ownership/hand_over.dart';
import '../ownership/original_tools.dart';
import '../ownership/share_original.dart';
import '../ownership/ownership_history.dart';
import '../ownership/shared_original.dart';
import '../reports/report_button.dart';
import 'artist_line.dart';
import 'commission_callout.dart';
import 'comments.dart';
import 'data.dart';
import 'gallery.dart';
import 'like_button.dart';
import 'models.dart';
import 'more_from_artist.dart';
import 'owner_tools.dart';
import 'purchase_panel.dart';
import 'specs.dart';

class ArtworkPage extends ConsumerWidget {
  const ArtworkPage(this.slug, {super.key});
  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final art = ref.watch(artworkProvider(slug));
    if (!art.hasValue) {
      return PageBody.of(child: Loaded(art, builder: (_) => const SizedBox(), retry: () => ref.invalidate(artworkProvider(slug)), error: (e) => _missing(context, e)));
    }
    final a = art.requireValue;
    return Title(
      title: '${a.title} by ${a.artist.displayName} · Tulio',
      color: context.c.main,
      child: PageBody(
        onRefresh: () => ref.refresh(artworkProvider(slug).future),
        slivers: [
          SliverToBoxAdapter(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (a.isOwner) OwnerTools(a),
              if (a.original?.isMine ?? false)
                Padding(
                  padding: const EdgeInsets.only(bottom: 20),
                  child: OriginalTools(a.id, title: a.title, more: [
                    Button('Share', small: true, kind: Btn.ghost, icon: const Ico(TIcons.eye, size: 16), onTap: () => shareOriginal(context, a.id)),
                    if (a.isOwner) Button('Transfer', small: true, kind: Btn.ghost, onTap: () => handOverTo(context, artworkId: a.id, title: a.title)),
                  ]),
                ),
              if (a.original?.sharedWithMe ?? false) SharedOriginal(a),
              if (context.isLaptop)
                Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [Expanded(flex: 11, child: Gallery(a)), Expanded(flex: 10, child: _About(a))])
              else ...[
                Gallery(a),
                const SizedBox(height: 32),
                _About(a),
              ],
              if (a.moreFromArtist.isNotEmpty) MoreFromArtist(a),
              const SizedBox(height: 40),
            ]),
          ),
          Comments(a),
        ],
      ),
    );
  }

  Widget _missing(BuildContext context, Object error) {
    if (error is ApiError && error.status == 0) return Empty(title: 'No connection', body: 'Check your internet and try again.');
    if (error is ApiError && error.status == 403) {
      return Empty(title: 'This work is marked mature', body: 'Log in to view work marked as mature.', action: Button('Log in', onTap: () => context.open(loginFor('/art/$slug'))));
    }
    return Empty(title: 'Artwork not found', body: 'It may have been removed or unpublished.', action: Button('Explore art', onTap: () => context.open('/explore')));
  }
}

/// Everything beside the picture.
class _About extends StatefulWidget {
  const _About(this.art);
  final ArtworkDetail art;

  @override
  State<_About> createState() => _AboutState();
}

class _AboutState extends State<_About> {
  late int _likes = widget.art.likeCount;
  late String? _listing = widget.art.listings.where((l) => l.available).firstOrNull?.id;

  @override
  Widget build(BuildContext context) {
    final (c, art) = (context.c, widget.art);
    final selected = art.listings.where((l) => l.id == _listing).firstOrNull;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Wrap(crossAxisAlignment: WrapCrossAlignment.center, children: [
        TextLink('Explore', size: 12, onTap: () => context.open('/explore')),
        Text(' / ', style: context.text(12, colour: c.muted)),
        TextLink(categoryLabel[art.category]!, size: 12, weight: 400, colour: c.muted, onTap: () => context.open('/explore?category=${art.category}')),
        Text(' / ${art.title}', style: context.text(12, colour: c.muted)),
      ]),
      const SizedBox(height: 8),
      Semantics(header: true, child: Text(art.title, style: context.title(context.isWide ? 36 : 30))),
      if (art.isMature) const Padding(padding: EdgeInsets.only(top: 8), child: Pill('Mature', tone: Tone.warn)),
      ArtistLine(art.artist),
      PurchasePanel(art: art, selected: selected, onSelect: (id) => setState(() => _listing = id)),
      const SizedBox(height: 16),
      Row(spacing: 8, children: [
        LikeButton(id: art.id, liked: art.liked, count: art.likeCount, onChanged: (n) => setState(() => _likes = n)),
        Text('${grouped(_likes)} likes', style: context.text(14, colour: c.muted)),
        const Spacer(),
        ReportButton(ReportTarget.artwork, art.id),
      ]),
      Specs(art, returnDays: selected?.returnDays),
      if (art.description?.isNotEmpty ?? false) Padding(padding: const EdgeInsets.only(top: 16), child: Text(art.description!, style: context.text(14, colour: c.ink2, height: 1.65))),
      if (art.tags.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Wrap(spacing: 8, runSpacing: 8, children: [
            for (final tag in art.tags) Tap(radius: 99, onTap: () => context.open('/explore?q=${Uri.encodeQueryComponent(tag)}'), child: Pill('#$tag', colour: c.ink2)),
          ]),
        ),
      if (art.original != null && (art.isOwner || art.original!.isMine)) OwnershipHistory(art.id),
      if (art.artist.commissionsOpen && !art.isOwner) CommissionCallout(art.artist),
    ]);
  }
}
