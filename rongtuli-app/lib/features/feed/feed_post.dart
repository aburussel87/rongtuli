import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import '../artists/artist_link.dart';
import '../artists/follow_button.dart';
import '../artworks/like_button.dart';
import '../artworks/models.dart';
import '../artworks/save_button.dart';
import 'visit.dart';

class FeedPost extends StatefulWidget {
  const FeedPost(this.art, {super.key});
  final ArtworkCard art;

  @override
  State<FeedPost> createState() => _FeedPostState();
}

class _FeedPostState extends State<FeedPost> with AutomaticKeepAliveClientMixin {
  late int _likes = widget.art.likeCount;

  /// Kept for the whole visit, so following from here shows "Following" instead of moving the post.
  late final bool _suggested = widget.art.suggested;

  @override
  bool get wantKeepAlive => _likes != widget.art.likeCount;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final (c, art) = (context.c, widget.art);
    final side = context.isWide ? 20.0 : 16.0;
    void open() => context.open('/art/${art.slug}');
    final shape = art.image == null ? 1.0 : (art.image!.height / art.image!.width).clamp(0.56, 1.35);
    return Seen(
      id: art.id,
      child: TulioCard(
        clip: true,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (_suggested) Padding(padding: EdgeInsets.fromLTRB(side, 12, side, 0), child: Text('Suggested for you', style: context.text(12, weight: 600, colour: c.muted))),
          Padding(
            padding: EdgeInsets.symmetric(horizontal: side, vertical: 12),
            child: Row(spacing: 12, children: [
              Expanded(
                child: ArtistLink(
                  username: art.artist.username,
                  name: art.artist.displayName,
                  avatarUrl: art.artist.avatarUrl,
                  note: '@${art.artist.username}${art.publishedAt == null ? '' : ' · ${timeAgo(art.publishedAt!)}'}',
                ),
              ),
              if (_suggested)
                FollowButton(username: art.artist.username, following: art.artist.isFollowing)
              else if (art.artist.commissionsOpen)
                Tap(onTap: () => context.open('/commission/${art.artist.username}'), child: const Pill('Commissions open', tone: Tone.good)),
            ]),
          ),
          Tap(
            label: art.title,
            onTap: open,
            builder: (context, hover, child) => ClipRect(child: AnimatedScale(scale: hover ? 1.04 : 1, duration: const Duration(milliseconds: 700), curve: Curves.easeOut, child: child)),
            child: AspectRatio(aspectRatio: 1 / shape, child: ColoredBox(color: c.surface2, child: art.image == null ? null : Picture(art.image!.url))),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(side, 8, side, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(spacing: 4, children: [
                LikeButton(
                  id: art.id,
                  liked: art.liked,
                  count: art.likeCount,
                  onChanged: (n) {
                    setState(() => _likes = n);
                    updateKeepAlive();
                  },
                ),
                IconTap(label: 'Comments', pad: 6, onTap: open, child: const Ico(TIcons.bubble, size: 22)),
                SaveButton(id: art.id, saved: art.saved),
                const SizedBox(width: 4),
                if (art.primaryListing case final listing?) Expanded(child: Align(alignment: Alignment.centerRight, child: Tap(radius: 99, onTap: open, child: _price(context, listing.priceCents)))),
              ]),
              const SizedBox(height: 4),
              Text('${grouped(_likes)} likes', style: context.text(12, weight: 700)),
              const SizedBox(height: 2),
              Tap(
                onTap: open,
                child: Text.rich(TextSpan(children: [
                  TextSpan(text: art.title, style: context.text(14, weight: 700)),
                  TextSpan(text: ' · ${art.medium}', style: context.text(14, colour: c.muted)),
                ])),
              ),
              if (art.description?.isNotEmpty ?? false)
                Padding(padding: const EdgeInsets.only(top: 4), child: Text(art.description!, maxLines: 3, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.ink2))),
              if (art.commentCount > 0) Padding(padding: const EdgeInsets.only(top: 4), child: TextLink('View all ${art.commentCount} comments', size: 12, weight: 400, colour: c.muted, onTap: open)),
            ]),
          ),
        ]),
      ),
    );
  }

  Widget _price(BuildContext context, int cents) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
        decoration: BoxDecoration(color: context.c.inkFill, borderRadius: BorderRadius.circular(99), boxShadow: const [BoxShadow(color: Color(0x991E1A3D), blurRadius: 18, spreadRadius: -8, offset: Offset(0, 8))]),
        child: Text.rich(
          TextSpan(children: [
            TextSpan(text: money(cents), style: context.text(12.5, weight: 700, colour: Colors.white)),
            TextSpan(text: ' · ${widget.art.listingLabel}', style: context.text(12.5, colour: Colors.white.withValues(alpha: 0.8))),
          ]),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      );
}
