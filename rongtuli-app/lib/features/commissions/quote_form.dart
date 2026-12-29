import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../posting/due_fields.dart';
import '../posting/form_bar.dart';
import '../posting/words.dart';
import '../protect/off_platform_warning.dart';
import 'data.dart';

/// "50" for 5000 paisa, as it stands in a text box.
String inTaka(int paisa) => paisa % 100 == 0 ? '${paisa ~/ 100}' : (paisa / 100).toStringAsFixed(2);

/// The price and date an artist offers. It starts from the current quote.
class QuoteForm extends ConsumerStatefulWidget {
  const QuoteForm(this.c, {super.key, required this.send});
  final CommissionDetail c;
  final Future<void> Function(Json) send;

  @override
  ConsumerState<QuoteForm> createState() => _QuoteFormState();
}

class _QuoteFormState extends ConsumerState<QuoteForm> with Acting {
  late final _price = input(inTaka(widget.c.priceCents)), _note = input(widget.c.quoteNote ?? ''), _delivery = input('${widget.c.quoteCents == null ? usualDeliveryDays : widget.c.deliveryDays}');
  late DateTime? _due = widget.c.dueDate;

  Future<void> _send() async {
    final price = toPaisa(_price.text);
    if (wrong([if (price == null || price <= 0) 'Fill in your price in taka', DueFields.problem(widget.c.form, _due, _delivery.text)])) return;
    final note = _note.text.trim();
    if (await act(() => widget.send({'quoteCents': price, 'dueDate': dayOf(_due!), if (widget.c.form == WorkForm.hardCopy) 'deliveryDays': DueFields.daysOf(widget.c.form, _delivery.text), if (note.isNotEmpty) 'note': note})) && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final fees = ref.watch(pricingProvider).value?.feeSentence ?? '';
    final form = widget.c.form;
    final once = switch (form) { WorkForm.hardCopy => 'it has arrived and they confirm it', WorkForm.digital => 'they own the original and confirm it', null => 'they confirm the finished piece' };
    return Stacked([
      if (form != null) FormBar(form, toMake: true),
      Field(label: form == WorkForm.hardCopy ? 'Price with delivery ($taka)' : 'Price ($taka)', child: TextBox(controller: _price, keyboard: const TextInputType.numberWithOptions(decimal: true))),
      DueFields(form: form, due: _due, delivery: _delivery, onDue: (d) => setState(() => _due = d)),
      Field(label: 'Note to the buyer (optional)', child: TextBox(controller: _note, lines: 3, maxLines: 6, maxLength: 1000, capitals: TextCapitalization.sentences, hint: "What's included, sizes, file formats…")),
      ListenableBuilder(listenable: _note, builder: (_, _) => OffPlatformWarning(_note.text)),
      Text('The buyer pays the full price when they accept. Tulio holds it and releases it to you once $once. The time starts when they pay. $fees', style: context.text(12, colour: context.c.muted)),
      Button('Send quote', wide: true, busy: busy, onTap: _send),
    ]);
  }
}
