import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/theme/theme.dart';
import '../../widgets/picture/private_picture.dart';
import '../../widgets/ui/ui.dart';
import '../disputes/dispute_form.dart';
import '../disputes/support_cases.dart';
import '../orders/order_page.dart' show ReviewPanel;
import 'commission_work.dart';
import 'data.dart';

/// The other side, the terms, the brief and its references.
class CommissionSidebar extends ConsumerWidget {
  const CommissionSidebar(this.c, {super.key});
  final CommissionDetail c;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final colours = context.c;
    final other = c.other;
    final references = c.files.where((f) => f.kind == 'REFERENCE');
    return Stacked(gap: 24, [
      Panel(gap: 12, children: [
        if (other != null) PersonRow(name: other.displayName, username: other.username, avatarUrl: other.avatarUrl, note: c.isBuyer ? 'Artist' : 'Buyer'),
        Fact('Package', c.packageName),
        Fact(c.quoteCents == null ? 'Starting price' : 'Agreed price', money(c.priceCents)),
        if (c.buyerFeeCents > 0) Fact('Fees', money(c.buyerFeeCents)),
        if (c.artistFeeCents > 0) Fact('Fees', '−${money(c.artistFeeCents)}'),
        if (c.paidCents > 0) Fact(c.isConfirmed ? 'Paid and released' : 'Paid, held by Tulio', money(c.paidCents + c.buyerFeeCents)),
        if (c.refundCents > 0) Fact('Refunded', money(c.refundCents)),
        if (c.budgetCents != null) Fact("Buyer's budget", money(c.budgetCents)),
        Fact('Use', c.commercial ? 'Commercial' : 'Personal'),
        if (c.neededBy != null) Fact('Needed by', dateText(c.neededBy)),
        if (c.dueDate != null) Fact('Delivery date', dateText(c.dueDate)),
        Fact('Change rounds', '${c.changeRoundsUsed} of ${c.changeRoundsIncluded} used'),
        if (c.quoteNote?.isNotEmpty ?? false)
          Container(padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: colours.surface2, borderRadius: BorderRadius.circular(16)), child: Text('“${c.quoteNote}”', style: context.text(14))),
      ]),
      Panel(title: 'Brief', small: true, gap: 10, children: [
        Text(c.brief, style: context.text(14, colour: colours.ink2)),
        if (references.isNotEmpty) Wrap(spacing: 8, runSpacing: 8, children: [for (final f in references) PrivateThumb(c.filePath(f), name: 'the reference picture')]),
      ]),
      if (c.review case final r?) ReviewPanel(r),
      if (c.cases.isNotEmpty) SupportCases(c.cases),
      if (c.can('cancel') || c.can('dispute'))
        Wrap(spacing: 20, runSpacing: 8, children: [
          if (c.can('cancel'))
            TextLink('Cancel commission',
                colour: colours.badText,
                onTap: () => ask(context,
                    title: 'Cancel this commission?',
                    warning: c.cancelOutcome,
                    hint: 'Reason (optional)',
                    yes: 'Cancel commission',
                    kind: Btn.danger,
                    run: (a) => commissionStep(ref, c.id, 'cancel', 'Commission cancelled', body: {if (a.text.isNotEmpty) 'reason': a.text}))),
          if (c.can('dispute')) TextLink('Problem? Open a case', onTap: () => openCase(context, selling: !c.isBuyer, about: {'commissionId': c.id})),
        ]),
    ]);
  }
}
