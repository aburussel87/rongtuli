import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../ui/tap.dart';
import 'brand_mark.dart';
import 'living_o.dart';

export 'brand_mark.dart';

/// "tulio", with an o that never stands still.
class Wordmark extends StatelessWidget {
  const Wordmark({super.key, this.size = 22, this.colour});
  final double size;
  final Color? colour;

  @override
  Widget build(BuildContext context) {
    final ex = size * 0.53;
    final o = ex * 1.24;
    return Semantics(
      label: 'tulio',
      excludeSemantics: true,
      child: Text.rich(
        TextSpan(children: [
          const TextSpan(text: 'tuli'),
          WidgetSpan(
            alignment: PlaceholderAlignment.baseline,
            baseline: TextBaseline.alphabetic,
            child: Padding(
              padding: EdgeInsets.only(left: size * 0.04),
              child: Baseline(baseline: o - ex * 0.12, baselineType: TextBaseline.alphabetic, child: LivingO(size: o)),
            ),
          ),
        ]),
        maxLines: 1,
        style: context.title(size, weight: 800, colour: colour),
      ),
    );
  }
}

/// The picture and the name. Tapping it goes to the feed.
class Logo extends StatelessWidget {
  const Logo({super.key, this.name = true, this.markSize = 30, this.size = 22, this.colour});
  final bool name;
  final double markSize, size;
  final Color? colour;

  @override
  Widget build(BuildContext context) => Tap(
        label: 'Tulio home',
        onTap: () => context.open('/'),
        child: Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [BrandMark(size: markSize), if (name) Wordmark(size: size, colour: colour)]),
      );
}
