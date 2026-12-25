import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/button.dart';
import 'art_card.dart';
import 'models.dart';

class MoreFromArtist extends StatelessWidget {
  const MoreFromArtist(this.art, {super.key});
  final ArtworkDetail art;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 48),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Flexible(child: Text('More from ${firstName(art.artist.displayName)}', style: context.title(context.isWide ? 22 : 18))),
            TextLink('View profile', onTap: () => context.open('/@${art.artist.username}')),
          ]),
          LayoutBuilder(builder: (context, box) {
            final columns = context.isMedium ? 4 : 2;
            final width = (box.maxWidth - 16 * (columns - 1)) / columns;
            return Wrap(spacing: 16, runSpacing: 16, children: [for (final a in art.moreFromArtist) SizedBox(width: width - 0.01, child: ArtCard(a, showArtist: false, square: true))]);
          }),
        ]),
      );
}
