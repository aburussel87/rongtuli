import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/config.dart';
import 'tulio_image.dart';

/// A picture from Tulio: an artwork, a photo or a banner.
class Picture extends StatelessWidget {
  const Picture(this.url, {super.key, this.bytes, this.alt, this.fit = BoxFit.cover, this.fallback});
  final String url;

  /// The picture itself, when it isn't on Tulio yet. Then the url doesn't count.
  final Uint8List? bytes;
  final String? alt;
  final BoxFit fit;

  /// Shown when it can't be loaded. Without it the space stays empty.
  final Widget? fallback;

  @override
  Widget build(BuildContext context) {
    final ImageProvider source = switch (bytes) {
      final bytes? => MemoryImage(bytes),
      _ when SealedImage.isSealed(url) => SealedImage(url),
      _ => NetworkImage(Config.requestBase.resolve(url).toString(), webHtmlElementStrategy: kIsWeb ? WebHtmlElementStrategy.fallback : WebHtmlElementStrategy.never),
    };
    return LayoutBuilder(builder: (context, box) {
      // No more pixels than the screen shows: saves a lot of memory in a long feed. In steps, so a
      // changing window doesn't decode it again and again.
      final longest = [if (box.hasBoundedWidth) box.maxWidth, if (box.hasBoundedHeight) box.maxHeight].fold<double>(0, (a, b) => a > b ? a : b);
      final pixels = (longest * MediaQuery.devicePixelRatioOf(context) * 1.25 / 200).ceil() * 200;
      return Image(
        image: longest == 0 ? source : ResizeImage(source, width: pixels, height: pixels, policy: ResizeImagePolicy.fit),
        fit: fit,
        width: double.infinity,
        height: double.infinity,
        semanticLabel: alt,
        excludeFromSemantics: alt == null,
        gaplessPlayback: true,
        filterQuality: FilterQuality.medium,
        frameBuilder: (_, child, frame, atOnce) => atOnce ? child : AnimatedOpacity(opacity: frame == null ? 0 : 1, duration: const Duration(milliseconds: 250), child: child),
        errorBuilder: (_, _, _) => fallback ?? const SizedBox.expand(),
      );
    });
  }
}
