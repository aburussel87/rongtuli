import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/pricing.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../posting/due_fields.dart';
import '../posting/form_bar.dart';
import '../posting/words.dart';
import '../protect/off_platform_warning.dart';
import 'job_page.dart' show jobStep;
import 'models.dart';

class ApplyForm extends ConsumerStatefulWidget {
  const ApplyForm(this.job, {super.key});
  final JobDetail job;

  @override
  ConsumerState<ApplyForm> createState() => _ApplyFormState();
}

class _ApplyFormState extends ConsumerState<ApplyForm> with Acting {
  late final _why = input(), _price = input(), _delivery = input('$usualDeliveryDays');
  DateTime? _due;

  Future<void> _send() async {
    final price = toPaisa(_price.text);
    if (wrong([need('Why you?', _why.text, min: 20), if (price == null || price <= 0) 'Fill in your price in taka', DueFields.problem(widget.job.form, _due, _delivery.text)])) return;
    await requireAdult(context, ref, () => act(() => jobStep(ref, widget.job.id, 'apply', 'Your offer is sent', {'message': _why.text.trim(), 'priceCents': price, 'dueDate': dayOf(_due!), if (widget.job.form == WorkForm.hardCopy) 'deliveryDays': DueFields.daysOf(widget.job.form, _delivery.text)})));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final (needed, have) = (widget.job.creditsNeeded, widget.job.myCredits);
    final price = Cost(needed, ref.watch(pricingProvider).value?.cost(Charge.credits).was ?? 0);
    final credits = count(needed, 'credit');
    return Panel(title: 'Send your offer', children: [
      if (price.was > 0) Row(spacing: 6, children: [Text('Applying:', style: context.text(14, colour: c.muted)), Flexible(child: PriceTag(price, show: (n) => count(n, 'credit')))]),
      if (needed > 0)
        Text('${price.was > 0 ? '' : 'Applying uses $credits. '}You have $have. Credits come back only if Tulio removes the job.', style: context.text(14, colour: c.muted))
      else if (price.was == 0)
        Text('Applying is free right now.', style: context.text(14, colour: c.muted)),
      if (have < needed)
        Button('Get credits', wide: true, onTap: () => context.open('/studio/plan#credits'))
      else ...[
        if (widget.job.form case final form?) FormBar(form, toMake: true),
        Field(label: 'Why you?', child: TextBox(controller: _why, lines: 5, maxLines: 10, maxLength: 2000, capitals: TextCapitalization.sentences, hint: 'How you would do it, and similar work you made')),
        ListenableBuilder(listenable: _why, builder: (_, _) => OffPlatformWarning(_why.text)),
        Field(
          label: 'Your price ($taka)',
          hint: widget.job.form == WorkForm.hardCopy ? 'Everything the buyer pays, delivery included.' : null,
          child: TextBox(controller: _price, keyboard: const TextInputType.numberWithOptions(decimal: true)),
        ),
        DueFields(form: widget.job.form, due: _due, delivery: _delivery, onDue: (d) => setState(() => _due = d)),
        Text('Only promise a day you can keep: being on time earns experience, not finishing costs it.', style: context.text(12, colour: c.muted)),
        Button(needed > 0 ? 'Apply for $credits' : 'Apply', wide: true, busy: busy, onTap: _send),
      ],
    ]);
  }
}
