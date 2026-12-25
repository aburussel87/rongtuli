import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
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
  late final _price = input(inTaka(widget.c.priceCents)), _note = input(widget.c.quoteNote ?? '');
  late DateTime? _due = widget.c.dueDate;

  Future<void> _send() async {
    final price = toPaisa(_price.text);
    if (wrong([if (price == null || price <= 0) 'Fill in your price in taka', if (_due == null) 'Choose the delivery date'])) return;
    final note = _note.text.trim();
    if (await act(() => widget.send({'quoteCents': price, 'dueDate': dayOf(_due!), if (note.isNotEmpty) 'note': note})) && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final fees = ref.watch(pricingProvider).value?.feeSentence ?? '';
    return Stacked([
      Grid(columns: 2, gap: 12, children: [
        Field(label: 'Price ($taka)', child: TextBox(controller: _price, keyboard: const TextInputType.numberWithOptions(decimal: true))),
        Field(label: 'Delivery date', child: DateBox(label: 'Delivery date', value: _due, first: inDays(0), onChanged: (d) => setState(() => _due = d))),
      ]),
      Field(label: 'Note to the buyer (optional)', child: TextBox(controller: _note, lines: 3, maxLines: 6, maxLength: 1000, capitals: TextCapitalization.sentences, hint: "What's included, sizes, file formats…")),
      Text('The buyer pays the full price when they accept. Tulio holds it and releases it to you once they confirm the finished piece. $fees', style: context.text(12, colour: context.c.muted)),
      Button('Send quote', wide: true, busy: busy, onTap: _send),
    ]);
  }
}
