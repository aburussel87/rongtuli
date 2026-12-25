import 'package:flutter_staggered_grid_view/flutter_staggered_grid_view.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import 'art_card.dart';
import 'models.dart';

/// Cards of different heights in even columns, each going to the shortest one so far. Only what is near
/// the screen is built. `lead` goes before the artworks, in the same columns.
class Masonry extends StatelessWidget {
  const Masonry({super.key, required this.items, this.lead = const [], this.showArtist = true, this.priceOnImage = false});
  final List<ArtworkCard> items;
  final List<Widget> lead;
  final bool showArtist, priceOnImage;

  static const _idealColumn = 250;

  @override
  Widget build(BuildContext context) {
    final gap = context.isWide ? 20.0 : 12.0;
    return SliverLayoutBuilder(
      builder: (context, constraints) => SliverMasonryGrid.count(
        crossAxisCount: (constraints.crossAxisExtent / _idealColumn).round().clamp(2, 5),
        crossAxisSpacing: gap,
        mainAxisSpacing: context.isWide ? 20 : 14,
        childCount: lead.length + items.length,
        itemBuilder: (context, i) => i < lead.length ? lead[i] : ArtCard(items[i - lead.length], key: ValueKey(items[i - lead.length].id), showArtist: showArtist, priceOnImage: priceOnImage),
      ),
    );
  }
}
