import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'picture.dart';

/// A small square picture beside what it belongs to.
class SmallPicture extends StatelessWidget {
  const SmallPicture(this.url, {super.key, this.size = 64, this.radius = 16, this.ring = false});
  final String? url;
  final double size, radius;

  /// A fine edge, for pictures that lie over each other.
  final bool ring;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        clipBehavior: Clip.antiAlias,
        foregroundDecoration: ring ? BoxDecoration(borderRadius: BorderRadius.circular(radius), border: Border.all(color: context.c.surface, width: 2)) : null,
        decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(radius)),
        child: url == null ? null : Picture(url!),
      );
}
