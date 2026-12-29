import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../disputes/dispute_form.dart';
import '../keys/key_gate.dart';
import '../orders/data.dart';
import '../receipts/receipt_link.dart';
import 'accept_offer.dart';
import 'data.dart';
import 'hand_over.dart';

/// What the panel shows of the order or commission it belongs to. `picture`: the small copy the buyer saw.
/// `blocked`: a case is open, so nothing moves. `opensAt`: where the new owner opens it.
typedef Sale = ({String title, String buyer, Widget? picture, bool confirmed, bool blocked, String? opensAt, Map<String, String> about});

/// Where the ownership is, on the order's or commission's page, and the one thing to do next.
class TransferPanel extends ConsumerStatefulWidget {
  const TransferPanel(this.t, {super.key, required this.sale, required this.selling});
  final Sale sale;
  final TransferLink t;
  final bool selling;

  @override
  ConsumerState<TransferPanel> createState() => _TransferPanelState();
}

class _TransferPanelState extends ConsumerState<TransferPanel> with Acting {
  Sale get _sale => widget.sale;
  TransferLink get _t => widget.t;

  Future<void> _makeKeys() async {
    if (await requireKeys(context, ref) == null || !mounted) return;
    ref.ownershipChanged();
    ref.read(toastsProvider.notifier).good('You’re ready. The seller has been told.');
  }

  Future<void> _look() async {
    final keys = await requireKeys(context, ref);
    if (keys == null || !mounted) return;
    OpenedOffer? offer;
    await act(() async => offer = await fetchOffer(ref.read(apiProvider), _t.id, keys));
    if (offer == null || !mounted) return;
    final verdict = await showOffer(context, offer!, visible: _sale.picture);
    if (verdict == Verdict.wrong && mounted) await openCase(context, selling: false, about: _sale.about);
  }

  String get _words {
    final selling = widget.selling;
    return switch (_t.status) {
      'WAITING' when selling => _t.buyerHasKeys ? 'It’s paid. Hand over the ownership now.' : 'It’s paid. The buyer still has to make their keys. We tell you when they are ready.',
      'WAITING' => _t.buyerHasKeys ? 'The seller has been told to hand over the ownership. You see it here at once.' : 'Make your keys first, so the seller can lock the original for you.',
      'OFFERED' when _t.sendAgain => selling ? 'The buyer has new keys. Hand it over once more.' : 'You have new keys, so the seller has to hand it over once more. They have been told.',
      'OFFERED' => selling ? 'You handed it over. The buyer looks at it and accepts it.' : 'The original is here, locked for you. Look at it, then accept it.',
      'ACCEPTED' => selling ? 'The buyer owns the original now. Your key no longer opens it.' : 'You own the original. Only your key opens it.',
      'RETURNED' => selling ? 'The sale was refunded. You own it again and your key works.' : 'You got your money back, so the seller owns it again.',
      _ => 'The sale was cancelled. The seller still owns it.',
    };
  }

  Widget? get _next {
    if (_sale.blocked) return null;
    if (widget.selling) {
      final ready = (_t.status == 'WAITING' && _t.buyerHasKeys) || _t.sendAgain;
      return ready ? Button('Transfer ownership', onTap: () => handOverTo(context, artworkId: _t.artworkId, title: _sale.title, username: _sale.buyer)) : null;
    }
    if (_t.status == 'WAITING' && !_t.buyerHasKeys) return Button('Make my keys', onTap: _makeKeys);
    if (_t.status == 'OFFERED' && !_t.sendAgain) return Button(busy ? 'Opening it on this device…' : 'Look at it', busy: busy, onTap: _look);
    if (_sale.opensAt case final place? when _t.status == 'ACCEPTED') return Button('Open your original', kind: Btn.soft, icon: const Ico(TIcons.check, size: 16), onTap: () => context.open(place));
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final step = switch (_t.status) { 'WAITING' => 0, 'OFFERED' => 1, 'ACCEPTED' => _sale.confirmed ? 3 : 2, _ => -1 };
    return Panel(children: [
      Row(spacing: 8, children: [Ico(TIcons.keyIcon, size: 20, colour: c.primaryText), Text('Ownership', style: context.text(16, weight: 700))]),
      if (step >= 0) StepBar(const ['Paid and held', 'Handed over', 'Accepted', 'Confirmed'], at: step),
      Semantics(liveRegion: true, child: Prose('$_words [Learn more](/learn/ownership)', colour: c.ink2)),
      if (_next case final next?) Align(alignment: Alignment.centerLeft, child: next),
      if (const ['ACCEPTED', 'RETURNED'].contains(_t.status)) ReceiptLink('transfer', _t.id, text: 'Ownership receipt'),
    ]);
  }
}
