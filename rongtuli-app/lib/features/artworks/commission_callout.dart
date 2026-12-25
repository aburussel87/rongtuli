import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/button.dart';
import 'models.dart';

class CommissionCallout extends StatelessWidget {
  const CommissionCallout(this.artist, {super.key});
  final ArtistSummary artist;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final first = firstName(artist.displayName);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 20),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: c.goodSoft, borderRadius: BorderRadius.circular(16)),
      child: Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 12, runSpacing: 12, children: [
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Want something made just for you?', style: context.text(15, weight: 700, colour: c.goodText)),
          Text("$first's commissions are open${artist.commissionFromCents == null ? '' : ' · from ${money(artist.commissionFromCents)}'}", style: context.text(12, colour: c.goodText)),
        ]),
        Button('Commission $first', kind: Btn.good, small: true, onTap: () => context.open('/commission/${artist.username}')),
      ]),
    );
  }
}
