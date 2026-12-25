import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/art_card.dart';
import '../artworks/models.dart';
import '../jobs/job_card.dart';
import 'placements.dart';

/// A paid placement with its tag. `wide` for lists, otherwise a tile for grids.
class PromotedCard extends ConsumerWidget {
  const PromotedCard(this.p, {super.key, this.wide = false});
  final Placement p;
  final bool wide;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    void opened() => countClick(ref, p.id);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 6, children: [
      // Every paid placement carries this, so nobody takes it for a normal result.
      Tap(
        onTap: () => context.open('/legal/selling'),
        child: Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
          Ico(TIcons.megaphone, size: 14, colour: context.c.muted),
          Flexible(child: Text('Promoted${p.ad == null ? '' : ' by ${p.ad!.company}'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, weight: 600, colour: context.c.muted))),
        ]),
      ),
      if (p.artwork case final art?) ArtCard(art, onOpen: opened),
      if (p.job case final job?) JobCard(job, onOpen: opened),
      if (p.profile case final profile?) _profile(context, profile, opened),
      if (p.ad != null) _ad(context, opened),
    ]);
  }

  Widget _profile(BuildContext context, ArtistSummary a, VoidCallback opened) {
    final align = wide ? CrossAxisAlignment.start : CrossAxisAlignment.center;
    final words = Column(crossAxisAlignment: align, children: [
      Text(a.displayName, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
      Text(a.location ?? '@${a.username}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: context.c.muted)),
      if (a.bio != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(a.bio!, maxLines: 2, textAlign: wide ? null : TextAlign.center, overflow: TextOverflow.ellipsis, style: context.text(14, colour: context.c.ink2))),
    ]);
    final photo = Avatar(name: a.displayName, username: a.username, url: a.avatarUrl, size: wide ? 56 : 72);
    return Tap(
      onTap: () {
        opened();
        context.open('/@${a.username}');
      },
      child: TulioCard(
        padding: const EdgeInsets.all(16),
        child: wide
            ? Row(spacing: 12, children: [photo, Expanded(child: words), if (a.commissionsOpen && context.isWide) const Pill('Commissions open', tone: Tone.good)])
            : SizedBox(width: double.infinity, child: Column(spacing: 12, children: [photo, words])),
      ),
    );
  }

  Widget _ad(BuildContext context, VoidCallback opened) {
    final ad = p.ad!;
    final picture = Picture(ad.imageUrl);
    final words = Padding(
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 4, children: [
        Text(ad.headline, style: context.text(16, weight: 700)),
        if (ad.body != null) Text(ad.body!, maxLines: 3, overflow: TextOverflow.ellipsis, style: context.text(14, colour: context.c.ink2)),
        Text(Uri.parse(ad.linkUrl).host.replaceFirst('www.', ''), style: context.text(12, colour: context.c.muted)),
      ]),
    );
    return Tap(
      onTap: () {
        opened();
        openOutside(ad.linkUrl);
      },
      child: TulioCard(
        clip: true,
        child: wide && context.isWide
            ? Row(children: [SizedBox(width: 224, height: 168, child: picture), Expanded(child: words)])
            : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [AspectRatio(aspectRatio: wide ? 2 : 4 / 3, child: picture), words]),
      ),
    );
  }
}
