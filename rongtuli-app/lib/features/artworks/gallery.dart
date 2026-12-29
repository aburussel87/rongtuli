import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/config.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import 'full_picture.dart';
import 'models.dart';

/// The main picture, with thumbnails when there is more than one.
class Gallery extends StatefulWidget {
  const Gallery(this.art, {super.key, this.preview});
  final ArtworkDetail art;

  /// Its pictures before they are saved: they can be looked through, but not downloaded.
  final List<ArtImage>? preview;

  @override
  State<Gallery> createState() => _GalleryState();
}

class _GalleryState extends State<Gallery> {
  int _at = 0;

  @override
  Widget build(BuildContext context) {
    final (art, images) = (widget.art, widget.preview ?? widget.art.images);
    if (images.isEmpty) return const SizedBox.shrink();
    final image = images[math.min(_at, images.length - 1)];
    // The whole picture fits on the screen: this much goes to the header, the owner's bar and the thumbnails.
    final taken = 152 + (art.isOwner ? 80 : 0) + (images.length > 1 ? 88 : 0);
    final tallest = math.max(256.0, MediaQuery.sizeOf(context).height - taken);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Tap(
        label: 'See ${art.title} full screen',
        radius: 28,
        onTap: () => showFullPicture(context, image, art.title),
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(28), boxShadow: context.c.softShadow),
          child: LayoutBuilder(
            builder: (context, box) => SizedBox(width: box.maxWidth, height: math.min(tallest, box.maxWidth * image.height / image.width), child: Picture(image.url, bytes: image.bytes, key: ValueKey(image.id ?? _at), alt: art.title, fit: BoxFit.contain)),
          ),
        ),
      ),
      if (art.freeDownload && !art.listings.any((l) => l.type == 'DIGITAL'))
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: IgnorePointer(
            ignoring: widget.preview != null,
            child: Button('Free download', small: true, kind: Btn.soft, icon: const Ico(TIcons.download, size: 16), onTap: () => openOutside('${Config.apiUrl}/api/artworks/${art.id}/images/${image.id}/download')),
          ),
        ),
      if (images.length > 1)
        Padding(
          padding: const EdgeInsets.only(top: 12),
          // The main picture and its four supporting ones fit next to each other.
          child: LayoutBuilder(builder: (context, box) {
            final thumb = math.min(90.0, ((box.maxWidth - 4 * 8) / 5).floorToDouble());
            return Wrap(spacing: 8, runSpacing: 8, children: [
              for (final (i, other) in images.indexed)
                Tap(
                  label: i == 0 ? 'Main picture' : 'Supporting picture $i',
                  selected: i == _at,
                  onTap: () => setState(() => _at = i),
                  child: Container(
                    width: thumb,
                    height: thumb,
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: i == _at ? context.c.main : Colors.transparent, width: 2)),
                    child: ClipRRect(borderRadius: BorderRadius.circular(13), child: Picture(other.url, bytes: other.bytes)),
                  ),
                ),
            ]);
          }),
        ),
    ]);
  }
}
