import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/dashed.dart';
import '../../widgets/ui/ui.dart';

/// Opens the map, and shows whether there is a pin.
class PinCard extends StatelessWidget {
  const PinCard({super.key, required this.pinned, required this.note, required this.onOpen, required this.onRemove});
  final bool pinned;
  final String note;
  final VoidCallback onOpen, onRemove;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    Widget badge(Color fill, Color ink) => Container(width: 40, height: 40, alignment: Alignment.center, decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(12)), child: Ico(TIcons.mapPin, size: 20, colour: ink));
    if (!pinned) {
      return Dashed(
        colour: c.line,
        child: Tap(
          radius: 16,
          onTap: onOpen,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(spacing: 12, children: [
              badge(c.primarySoft, c.main),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text.rich(TextSpan(children: [
                    TextSpan(text: 'Pin it on the map ', style: context.text(14, weight: 600)),
                    TextSpan(text: '(optional)', style: context.text(14, colour: c.muted)),
                  ])),
                  Text('Search, move the map or use your current location. It fills in the address too.', style: context.text(12, colour: c.muted)),
                ]),
              ),
            ]),
          ),
        ),
      );
    }
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: c.goodSoft, borderRadius: BorderRadius.circular(16)),
      child: Row(spacing: 12, children: [
        badge(c.good, c.surface),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Pinned on the map', style: context.text(14, weight: 600, colour: c.good)),
            Semantics(liveRegion: true, child: Text(note, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.good))),
          ]),
        ),
        TextLink('Change', size: 12, colour: c.good, onTap: onOpen),
        IconTap(label: 'Remove pin', onTap: onRemove, pad: 4, child: Ico(TIcons.close, size: 16, colour: c.good)),
      ]),
    );
  }
}
