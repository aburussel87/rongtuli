import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/pricing.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

/// Opens a case on an order or commission whose payment is still held, then goes to it to add evidence.
/// `about`: {'orderId': …} or {'commissionId': …}.
Future<void> openCase(BuildContext context, {required bool selling, required Map<String, String> about}) async {
  final id = await showModal<String>(context, title: 'Open a case', builder: (_) => _DisputeForm(selling: selling, about: about));
  if (id != null && context.mounted) context.open('/disputes/$id');
}

class _DisputeForm extends ConsumerStatefulWidget {
  const _DisputeForm({required this.selling, required this.about});
  final bool selling;
  final Map<String, String> about;

  @override
  ConsumerState<_DisputeForm> createState() => _DisputeFormState();
}

class _DisputeFormState extends ConsumerState<_DisputeForm> with Acting {
  late final _reasons = widget.selling ? sellerReasons : buyerReasons;
  late String _kind = _reasons.first.kind;
  late final _reason = input();

  Future<void> _send() async {
    if (wrong([need('What happened?', _reason.text, min: 10)])) return;
    String? id;
    final sent = await act(changes: ['orders', 'commissions', 'disputes'], () async => id = (await ref.read(apiProvider).post<Json>('/disputes', {...widget.about, 'kind': _kind, 'reason': _reason.text.trim()}))['id'] as String);
    if (sent && mounted) Navigator.of(context).pop(id);
  }

  @override
  Widget build(BuildContext context) {
    final days = ref.watch(pricingProvider).value?.evidenceDays;
    final hint = [
      if (!widget.selling) 'Not liking the style, or changing your mind, is not a reason for a refund.',
      if (days != null) 'Next you can add photos and files. Both sides have ${count(days, 'day')} for that.',
    ].join(' ');
    return Stacked([
      Text('Try to agree in messages first. If you can’t, Tulio looks at both sides and decides. The payment stays held until then.', style: context.text(14, colour: context.c.ink2)),
      Field(
        group: true,
        label: 'What went wrong?',
        child: Stacked(gap: 0, [for (final r in _reasons) CheckRow(r.label, hint: r.hint, round: true, on: r.kind == _kind, onTap: () => setState(() => _kind = r.kind))]),
      ),
      Field(label: 'What happened?', hint: hint, child: TextBox(controller: _reason, lines: 4, maxLines: 8, maxLength: 2000, capitals: TextCapitalization.sentences, hint: 'What was agreed, and what you got instead')),
      Wrap(alignment: WrapAlignment.end, spacing: 8, runSpacing: 8, children: [Button('Back', kind: Btn.ghost, onTap: () => Navigator.of(context).pop()), Button('Open case', busy: busy, onTap: _send)]),
    ]);
  }
}
