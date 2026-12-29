import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/money.dart';
import '../../widgets/ui/ui.dart';
import '../checkout/address_fields.dart';
import '../protect/protect_note.dart';
import 'data.dart';

/// Paying for a hard copy: where should it go?
class PayForm extends ConsumerStatefulWidget {
  const PayForm(this.c, {super.key, required this.pay});
  final CommissionDetail c;
  final Future<void> Function(Json) pay;

  @override
  ConsumerState<PayForm> createState() => _PayFormState();
}

class _PayFormState extends ConsumerState<PayForm> with Acting {
  late final _address = Address(input, name: widget.c.buyer?.displayName ?? '', country: 'Bangladesh');

  Future<void> _pay() async {
    if (wrong(_address.problems)) return;
    if (await act(() => widget.pay({'shipping': _address.toJson()})) && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) => Stacked([
        AddressFields(_address),
        const ProtectNote('We hold your payment until it has arrived and you confirm it. Only the artist sees your address.'),
        Button('Accept and pay ${money(widget.c.owedCents + widget.c.buyerFeeCents)}', wide: true, busy: busy, onTap: _pay),
      ]);
}
