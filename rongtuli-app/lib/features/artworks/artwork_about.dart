import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../ownership/ownership_history.dart';
import '../reports/report_button.dart';
import 'artist_line.dart';
import 'commission_callout.dart';
import 'like_button.dart';
import 'models.dart';
import 'purchase_panel.dart';
import 'specs.dart';

/// Everything beside the picture. `preview`: its artist looks at it before it is published.
class ArtworkAbout extends StatefulWidget {
  const ArtworkAbout(this.art, {super.key, this.preview = false});
  final ArtworkDetail art;
  final bool preview;

  @override
  State<ArtworkAbout> createState() => _ArtworkAboutState();
}

class _ArtworkAboutState extends State<ArtworkAbout> {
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
      ArtistLine(art.artist, preview: widget.preview),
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
