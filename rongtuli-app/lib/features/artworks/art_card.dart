import 'package:material_ui/material_ui.dart';

import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import 'models.dart';

/// A grid's tile: the picture with a format badge, then title, artist and price.
class ArtCard extends StatelessWidget {
  const ArtCard(this.art, {super.key, this.showArtist = true, this.priceOnImage = false, this.square = false, this.onOpen});
  final ArtworkCard art;
  final bool showArtist, priceOnImage, square;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final label = priceOnImage && art.priceFromCents != null ? money(art.priceFromCents) : art.badge;
    return Tap(
      label: '${art.title} by ${art.artist.displayName}',
      radius: 20,
      onTap: () {
        onOpen?.call();
        context.open('/art/${art.slug}');
      },
      builder: (context, hover, _) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        AspectRatio(
          aspectRatio: square ? 1 : 1 / art.tileRatio,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 350),
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(20), boxShadow: hover ? c.popShadow() : c.softShadow),
            child: Stack(fit: StackFit.expand, children: [
              if (art.image != null) AnimatedScale(scale: hover ? 1.06 : 1, duration: const Duration(milliseconds: 700), curve: Curves.easeOut, child: Picture(art.image!.url)),
              Positioned(left: 12, top: priceOnImage ? null : 12, bottom: priceOnImage ? 12 : null, child: Pill(label, fill: Colors.white.withValues(alpha: 0.95), colour: night)),
              if (art.status == 'PUBLISHED' && art.hiddenByPlan)
                Positioned(left: 12, top: priceOnImage ? 12 : null, bottom: priceOnImage ? null : 12, child: Pill('Hidden: free plan', fill: c.bad, colour: Colors.white)),
              if (art.status != 'PUBLISHED') Positioned(right: 12, top: 12, child: Pill(art.stateLabel, tone: Tone.warn)),
              if (art.public && art.aiGenerated) Positioned(right: 12, top: 12, child: Semantics(label: 'AI-generated', excludeSemantics: true, child: Pill('AI', fill: Colors.white.withValues(alpha: 0.95), colour: night))),
            ]),
          ),
        ),
        if (!priceOnImage)
          Padding(
            padding: const EdgeInsets.fromLTRB(2, 8, 2, 0),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(art.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 700, colour: hover ? c.primaryText : c.ink)),
                  if (showArtist) Text(art.artist.displayName, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
                ]),
              ),
              if (art.priceFromCents != null) Text(money(art.priceFromCents), style: context.text(14, weight: 700)),
            ]),
          ),
      ]),
      child: const SizedBox(),
    );
  }
}
