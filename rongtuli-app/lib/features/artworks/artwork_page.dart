import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api_error.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/nav_links.dart';
import '../../layout/page_body.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../ownership/hand_over.dart';
import '../ownership/original_tools.dart';
import '../ownership/share_original.dart';
import '../ownership/shared_original.dart';
import 'artwork_about.dart';
import 'comments.dart';
import 'data.dart';
import 'gallery.dart';
import 'more_from_artist.dart';
import 'owner_tools.dart';

class ArtworkPage extends ConsumerWidget {
  const ArtworkPage(this.slug, {super.key});
  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final art = ref.watch(artworkProvider(slug));
    if (!art.hasValue) {
      return PageBody.of(child: Loaded(art, loader: const Skeleton(Shape.art), builder: (_) => const SizedBox(), retry: () => ref.invalidate(artworkProvider(slug)), error: (e) => _missing(context, e)));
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
                Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [Expanded(flex: 11, child: Gallery(a)), Expanded(flex: 10, child: ArtworkAbout(a))])
              else ...[
                Gallery(a),
                const SizedBox(height: 32),
                ArtworkAbout(a),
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
