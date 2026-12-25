import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/config.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import 'full_picture.dart';
import 'models.dart';

/// The main picture, with thumbnails when there is more than one.
class Gallery extends StatefulWidget {
  const Gallery(this.art, {super.key});
  final ArtworkDetail art;

  @override
  State<Gallery> createState() => _GalleryState();
}

class _GalleryState extends State<Gallery> {
  int _at = 0;

  @override
  Widget build(BuildContext context) {
    final art = widget.art;
    if (art.images.isEmpty) return const SizedBox.shrink();
    final image = art.images[math.min(_at, art.images.length - 1)];
    // The whole picture fits on the screen: this much goes to the header, the owner's bar and the thumbnails.
    final taken = 152 + (art.isOwner ? 80 : 0) + (art.images.length > 1 ? 88 : 0);
    final tallest = math.max(256.0, MediaQuery.sizeOf(context).height - taken);
    final thumb = context.isWide ? 90.0 : 74.0;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Tap(
        label: 'See ${art.title} full screen',
        radius: 28,
        onTap: () => showFullPicture(context, image, art.title),
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(28), boxShadow: context.c.softShadow),
          child: LayoutBuilder(
            builder: (context, box) => SizedBox(width: box.maxWidth, height: math.min(tallest, box.maxWidth * image.height / image.width), child: Picture(image.url, key: ValueKey(image.id), alt: art.title, fit: BoxFit.contain)),
          ),
        ),
      ),
      if (art.freeDownload && !art.listings.any((l) => l.type == 'DIGITAL'))
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Button('Free download', small: true, kind: Btn.soft, icon: const Ico(TIcons.download, size: 16), onTap: () => openOutside('${Config.apiUrl}/api/artworks/${art.id}/images/${image.id}/download')),
        ),
      if (art.images.length > 1)
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Wrap(spacing: 12, runSpacing: 12, children: [
            for (final (i, other) in art.images.indexed)
              Tap(
                label: 'Image ${i + 1}',
                selected: i == _at,
                onTap: () => setState(() => _at = i),
                child: Container(
                  width: thumb,
                  height: thumb,
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: i == _at ? context.c.main : Colors.transparent, width: 2)),
                  child: ClipRRect(borderRadius: BorderRadius.circular(13), child: Picture(other.url)),
                ),
              ),
          ]),
        ),
    ]);
  }
}
