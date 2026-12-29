import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'protect_note.dart';

/// The reminder that is always there where two people make a deal.
class DealHere extends StatelessWidget {
  const DealHere({super.key, this.centred = false});
  final bool centred;

  @override
  Widget build(BuildContext context) => Row(mainAxisAlignment: centred ? MainAxisAlignment.center : MainAxisAlignment.start, spacing: 4, children: [
        Text('Deal and pay on Tulio only.', style: context.text(11.5, colour: context.c.muted)),
        TextLink('Why', size: 11.5, onTap: () => openProtectPage(context)),
      ]);
}
