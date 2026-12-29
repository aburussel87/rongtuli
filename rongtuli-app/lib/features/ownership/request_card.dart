import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/small_picture.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import 'data.dart';

String _words(OwnershipRequest r) {
  final (mine, name, price) = (r.mine, r.buyer, r.priceCents);
  if (r.status == 'PAID') return mine ? 'You paid. The seller hands it over now.' : 'Paid by $name. Hand it over on the order’s page.';
  if (r.status == 'DECLINED') return mine ? 'The owner doesn’t want to sell it right now.' : 'You said no.';
  if (r.status == 'WITHDRAWN') return mine ? 'You took your request back.' : '$name no longer asks for it.';
  if (!r.available) return 'It can’t be bought right now.';
  if (r.status == 'PRICED') return mine ? 'Yours for ${money(price)}. Only you see this price.' : 'You offered it for ${money(price)}. Only $name sees this price.';
  if (!mine) return price != null ? 'It’s for sale at ${money(price)}. You can name another price for $name.' : 'Name a price for $name. Nobody else sees it.';
  return price != null ? 'It’s for sale at ${money(price)}. The owner may answer with another price.' : 'Waiting for the owner’s price.';
}

/// "I would like to own this", in a chat, with the answer and the next step. It follows every change by itself.
class RequestCard extends ConsumerStatefulWidget {
  const RequestCard(this.id, {super.key});
  final String id;

  @override
  ConsumerState<RequestCard> createState() => _RequestCardState();
}

class _RequestCardState extends ConsumerState<RequestCard> with Acting {
  late final _price = input();
  bool _pricing = false;

  Future<void> _answer(String what) => act(what: what, changes: ['ownership'], () => ref.read(apiProvider).post<Object?>('/ownership-requests/${widget.id}/$what'));

  Future<void> _send() async {
    final paisa = toPaisa(_price.text);
    if (wrong([if (paisa == null || paisa < 1000) 'Enter a price of at least ৳10'])) return;
    final done = await act(what: 'price', changes: ['ownership'], () => ref.read(apiProvider).put<Object?>('/ownership-requests/${widget.id}/price', {'priceCents': paisa}));
    if (done && mounted) setState(() => _pricing = false);
  }

  void _name(OwnershipRequest r) => setState(() {
        final price = r.priceCents;
        _price.text = price == null ? '' : (price % 100 == 0 ? '${price ~/ 100}' : '${price / 100}');
        _pricing = true;
      });

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final r = ref.watch(requestProvider(widget.id)).value;
    if (r == null) return const SizedBox.shrink();
    final canPrice = !r.mine && r.isOpen && r.available;
    return Container(
      width: MediaQuery.sizeOf(context).width >= 640 ? 288 : 256,
      margin: const EdgeInsets.only(top: 4),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), boxShadow: c.softShadow),
      child: Stacked(gap: 8, [
        Tap(
          radius: 12,
          onTap: () => context.open('/art/${r.slug}'),
          child: Row(spacing: 12, children: [
            SmallPicture(r.imageUrl, size: 56, radius: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(spacing: 4, children: [Ico(TIcons.keyIcon, size: 14, colour: c.primaryText), Text('Ownership', style: context.text(12, weight: 700, colour: c.primaryText))]),
                Text(r.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 700)),
              ]),
            ),
          ]),
        ),
        Semantics(liveRegion: true, child: Text(_words(r), style: context.text(14, colour: c.ink2))),
        if (canPrice && _pricing)
          Row(spacing: 8, children: [
            Expanded(child: TextBox(controller: _price, label: 'Price in taka', hint: '৳', autofocus: true, keyboard: const TextInputType.numberWithOptions(decimal: true), onSubmitted: (_) => _send())),
            Button('Send price', small: true, busy: doing('price'), onTap: _send),
          ]),
        Wrap(spacing: 8, runSpacing: 8, children: [
          if (r.mine && r.listingId != null) Button('Buy for ${money(r.priceCents)}', small: true, onTap: () => requireAdult(context, ref, () => context.open('/checkout?listing=${r.listingId}'))),
          if (canPrice && !_pricing) Button(r.status == 'PRICED' ? 'Change the price' : 'Name a price', small: true, onTap: () => _name(r)),
          if (r.isOpen)
            r.mine
                ? Button('Take back', small: true, kind: Btn.ghost, busy: doing('withdraw'), onTap: () => _answer('withdraw'))
                : Button('Say no', small: true, kind: Btn.ghost, busy: doing('decline'), onTap: () => _answer('decline')),
          if (r.order case final o?) Button('Order #${o.number}', small: true, kind: Btn.soft, onTap: () => context.open(r.mine ? '/orders/${o.id}' : '/studio/orders/${o.id}')),
        ]),
      ]),
    );
  }
}
