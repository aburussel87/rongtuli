import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../icons.dart';
import '../ui/ui.dart';

/// A picture only some members can load, by its address in the API: a chat's photo, a commission's sketch,
/// a case's evidence.
class PrivatePicture extends ConsumerWidget {
  const PrivatePicture(this.path, {super.key, this.alt, this.fit = BoxFit.cover, this.full = false});
  final String path;
  final String? alt;
  final BoxFit fit;

  /// With all its pixels, to look at closely.
  final bool full;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final api = ref.watch(apiProvider);
    return ReadyPicture(NetworkImage(api.url(path).toString(), headers: kIsWeb ? null : api.headers), alt: alt, fit: fit, full: full);
  }
}

/// How private pictures are drawn, wherever they come from.
class ReadyPicture extends StatelessWidget {
  const ReadyPicture(this.source, {super.key, this.alt, this.fit = BoxFit.cover, this.full = false});
  final ImageProvider source;
  final String? alt;
  final BoxFit fit;
  final bool full;

  @override
  Widget build(BuildContext context) {
    final pixels = (600 * MediaQuery.devicePixelRatioOf(context) / 200).ceil() * 200;
    return Image(
      image: full ? source : ResizeImage(source, width: pixels, height: pixels, policy: ResizeImagePolicy.fit),
      fit: fit,
      semanticLabel: alt,
      gaplessPlayback: true,
      filterQuality: FilterQuality.medium,
      loadingBuilder: full ? (_, child, p) => p == null ? child : const Center(child: Loader(small: true, label: 'Loading photo')) : null,
      errorBuilder: (context, _, _) => Center(child: Ico(TIcons.images, colour: context.c.muted)),
    );
  }
}

/// A small private picture that opens on the whole screen.
class PrivateThumb extends StatelessWidget {
  const PrivateThumb(this.path, {super.key, required this.name, this.size = 64});
  final String path, name;
  final double size;

  @override
  Widget build(BuildContext context) => Tap(
        label: 'See $name',
        onTap: () => showPicture(context, PrivatePicture(path, alt: name, fit: BoxFit.contain, full: true)),
        child: Container(width: size, height: size, clipBehavior: Clip.antiAlias, decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(12)), child: PrivatePicture(path)),
      );
}

/// A picture alone on the screen, to pinch and move.
void showPicture(BuildContext context, Widget picture) => showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Close',
      barrierColor: const Color(0xF20B0A12),
      transitionDuration: const Duration(milliseconds: 200),
      transitionBuilder: (_, animation, _, child) => FadeTransition(opacity: animation, child: child),
      pageBuilder: (context, _, _) => Stack(children: [
        Positioned.fill(child: InteractiveViewer(maxScale: 5, child: Center(child: picture))),
        Positioned(
          right: 12,
          top: 12 + MediaQuery.paddingOf(context).top,
          child: IconTap(label: 'Close', onTap: () => Navigator.of(context).pop(), child: const Ico(TIcons.close, size: 24, colour: Colors.white)),
        ),
      ]),
    );
