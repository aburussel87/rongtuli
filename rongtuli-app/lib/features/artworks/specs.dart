import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/button.dart';
import 'models.dart';

class Specs extends StatelessWidget {
  const Specs(this.art, {super.key, this.returnDays});
  final ArtworkDetail art;
  final int? returnDays;

  @override
  Widget build(BuildContext context) {
    final rows = {
      'Medium': art.medium,
      'Size': ?art.size,
      if (art.year != null) 'Year': '${art.year}',
      'Made': art.byHand ? 'By hand · no AI' : (art.aiGenerated ? 'Digitally · AI-generated' : 'Digitally, by the artist · no AI'),
      if (art.shipsFrom != null) 'Ships from': '${art.shipsFrom}${art.shippingDays == null ? '' : ' · ${art.shippingDays}'}',
      'Licence': licenceLabel[art.licence]!,
      if (returnDays != null) 'Returns': 'Change-of-mind returns within $returnDays days',
    };
    return Container(
      margin: const EdgeInsets.only(top: 16),
      padding: const EdgeInsets.symmetric(vertical: 16),
      decoration: BoxDecoration(border: Border.symmetric(horizontal: BorderSide(color: context.c.line))),
      child: Column(spacing: 8, children: [
        for (final MapEntry(:key, :value) in rows.entries)
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
            SizedBox(width: 110, child: Text(key, style: context.text(14, colour: context.c.muted))),
            Expanded(
              child: Wrap(spacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
                Text(value, style: context.text(14)),
                if (key == 'Licence') TextLink('What buyers get', size: 12, onTap: () => context.open('/legal/licensing')),
              ]),
            ),
          ]),
      ]),
    );
  }
}
