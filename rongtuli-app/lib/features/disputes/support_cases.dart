import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/nav.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

/// Links to the cases opened on an order or commission.
class SupportCases extends StatelessWidget {
  const SupportCases(this.cases, {super.key});
  final List<CaseLink> cases;

  @override
  Widget build(BuildContext context) => Panel(title: 'Support case', small: true, gap: 8, children: [
        for (final d in cases)
          Align(alignment: Alignment.centerLeft, child: TextLink('Case opened ${dateText(d.createdAt)} · ${d.status.toLowerCase().replaceAll('_', ' ')}', onTap: () => context.open('/disputes/${d.id}'))),
      ]);
}
