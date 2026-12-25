import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';

/// What something includes, with ticks.
class CheckList extends StatelessWidget {
  const CheckList(this.items, {super.key, this.columns = 1});
  final List<String> items;
  final int columns;

  @override
  Widget build(BuildContext context) => Grid(columns: columns, gap: 8, children: [
        for (final item in items) Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [Padding(padding: const EdgeInsets.only(top: 2), child: Ico(TIcons.check, size: 16, colour: context.c.goodText)), Expanded(child: Text(item, style: context.text(14)))]),
      ]);
}
