import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../widgets/ui/ui.dart';
import '../address/address_button.dart';
import 'draft.dart';

/// Its licence, where it is sent from, comments and maturity.
class PublishOptions extends StatelessWidget {
  const PublishOptions(this.d, {super.key});
  final ArtworkDraft d;

  static const _licences = {'PERSONAL': 'Personal use only', 'COMMERCIAL_ON_REQUEST': 'Commercial use on request', 'COMMERCIAL': 'Personal and commercial use'};

  @override
  Widget build(BuildContext context) => Stacked([
        Grid(columns: context.isWide ? 2 : 1, children: [
          Field(label: 'Licence', child: Select<String>(label: 'Licence', value: d.licence, options: _licences, onChanged: (v) => d.set(() => d.licence = v))),
          Field(
            label: 'Ships from',
            group: true,
            child: AddressButton(
              title: 'Ships from',
              note: 'Visitors only see the area, such as “Mirpur, Dhaka North”. The full address stays private.',
              empty: 'Add the address',
              place: d.shipsFromPlace,
              oldText: d.shipsFrom,
              onSaved: (place) => d.set(() => d.shipsFromPlace = place),
            ),
          ),
        ]),
        Stacked(gap: 0, [
          CheckRow('Allow comments', on: d.allowComments, onTap: () => d.set(() => d.allowComments = !d.allowComments)),
          CheckRow('Mark as mature (hidden by default)', on: d.isMature, onTap: () => d.set(() => d.isMature = !d.isMature)),
        ]),
      ]);
}
