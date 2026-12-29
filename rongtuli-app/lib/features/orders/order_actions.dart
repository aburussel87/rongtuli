import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/live/topics.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/ui/ui.dart';
import '../disputes/dispute_form.dart';
import '../protect/protect_note.dart';
import 'data.dart';

/// Every button this member has right now. The API says which ones.
class OrderActions extends ConsumerStatefulWidget {
  const OrderActions(this.o, {super.key, required this.selling});
  final Order o;
  final bool selling;

  static bool any(Order o) => o.canShip || o.canCancel || o.canMarkDelivered || o.canConfirm || o.canReview || o.canDispute;

  @override
  ConsumerState<OrderActions> createState() => _OrderActionsState();
}

class _OrderActionsState extends ConsumerState<OrderActions> with Acting {
  Order get o => widget.o;

  Future<void> _post(String step, String done, [Json? body]) async {
    final (toasts, orders, payouts) = (ref.read(toastsProvider.notifier), ref.read(topicProvider('orders').notifier), ref.read(topicProvider('payouts').notifier));
    await ref.read(apiProvider).post<Object?>('/orders/${o.id}/$step', body);
    orders.changed();
    payouts.changed();
    toasts.good(done);
  }

  void _confirm() => askConfirm(context, run: () => _post('confirm', 'Confirmed. The artist gets paid.'));
  void _delivered() => act(() => _post('delivered', 'Marked as delivered. The buyer can now confirm it.'));

  void _ship() => showModal<void>(context,
      title: 'Mark as shipped', builder: (_) => _ShipForm((carrier, tracking) => _post('ship', 'Marked as shipped. The buyer has been told.', {'carrier': carrier, 'trackingNumber': tracking})));

  void _cancel() => ask(context,
      title: 'Cancel this order?',
      body: 'The buyer gets a full refund and the item goes back on sale.',
      hint: 'Reason (shared with the buyer)',
      yes: 'Cancel order',
      kind: Btn.danger,
      run: (a) => _post('cancel', 'Order cancelled and refunded', {if (a.text.isNotEmpty) 'reason': a.text}));

  void _review() => ask(context,
      title: 'Rate your purchase', stars: true, min: 3, hint: 'How was the piece, packaging and delivery?', yes: 'Post review', run: (a) => _post('review', 'Thanks for your review!', {'rating': a.rating, 'body': a.text}));

  @override
  Widget build(BuildContext context) => Wrap(spacing: 8, runSpacing: 8, children: [
        if (o.canConfirm) Button(o.status == 'SHIPPED' ? 'It arrived, all good' : 'Confirm, all good', kind: Btn.good, onTap: _confirm),
        if (o.canShip) Button('Mark as shipped', onTap: _ship),
        if (o.canMarkDelivered) Button('Mark as delivered', kind: o.canShip ? Btn.soft : Btn.primary, busy: busy, onTap: _delivered),
        if (o.canReview) Button('Leave a review', kind: Btn.soft, onTap: _review),
        if (o.canCancel) Button('Cancel and refund', kind: Btn.ghost, colour: context.c.badText, onTap: _cancel),
        if (o.canDispute) Button('Problem? Open a case', kind: Btn.ghost, onTap: () => openCase(context, selling: widget.selling, about: {'orderId': o.id})),
      ]);
}

class _ShipForm extends ConsumerStatefulWidget {
  const _ShipForm(this.send);
  final Future<void> Function(String carrier, String tracking) send;

  @override
  ConsumerState<_ShipForm> createState() => _ShipFormState();
}

class _ShipFormState extends ConsumerState<_ShipForm> with Acting {
  late final _carrier = input(), _tracking = input();

  Future<void> _send() async {
    if (wrong([need('Carrier', _carrier.text), need('Tracking number', _tracking.text)])) return;
    if (await act(() => widget.send(_carrier.text.trim(), _tracking.text.trim())) && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) => Stacked([
        Field(label: 'Carrier', child: TextBox(controller: _carrier, maxLength: 60, hint: 'DHL, UPS, Royal Mail…')),
        Field(label: 'Tracking number', child: TextBox(controller: _tracking, maxLength: 80)),
        Button('Save and tell the buyer', wide: true, busy: busy, onTap: _send),
      ]);
}
