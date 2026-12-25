import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/live/topics.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import 'models.dart';
import 'save_button.dart';

/// Pick a format, then buy it, add it to the cart, or save the artwork.
class PurchasePanel extends ConsumerStatefulWidget {
  const PurchasePanel({super.key, required this.art, required this.selected, required this.onSelect});
  final ArtworkDetail art;
  final Listing? selected;
  final ValueChanged<String> onSelect;

  @override
  ConsumerState<PurchasePanel> createState() => _PurchasePanelState();
}

class _PurchasePanelState extends ConsumerState<PurchasePanel> {
  bool _adding = false;

  Future<void> _addToCart(String listing) async {
    setState(() => _adding = true);
    final toasts = ref.read(toastsProvider.notifier);
    try {
      await ref.read(apiProvider).post<Object?>('/cart', {'listingId': listing, 'quantity': 1});
      if (mounted) ref.read(topicProvider('cart').notifier).changed();
      toasts.good('Added to your cart', link: '/cart');
    } catch (e) {
      toasts.bad(e);
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final (art, selected) = (widget.art, widget.selected);
    final save = SaveButton(id: art.id, saved: art.saved);
    if (art.listings.isEmpty) {
      return Container(
        margin: const EdgeInsets.only(top: 24),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), boxShadow: c.softShadow),
        child: Row(children: [Expanded(child: Text("This piece isn't for sale.", style: context.text(14, colour: c.ink2))), save]),
      );
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const SizedBox(height: 24),
      Text('Choose a format', style: context.text(14, weight: 700)),
      const SizedBox(height: 8),
      Column(spacing: 12, children: [for (final l in art.listings) _format(context, l, l.id == selected?.id)]),
      if (selected != null) ...[
        const SizedBox(height: 20),
        Wrap(crossAxisAlignment: WrapCrossAlignment.end, spacing: 8, children: [
          Text(money(selected.priceCents), style: context.text(30, weight: 800)),
          Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Text(
              selected.type == 'DIGITAL' ? 'instant download after payment' : (selected.shippingCents > 0 ? '+ ${money(selected.shippingCents)} shipping' : 'plus shipping at checkout'),
              style: context.text(14, colour: c.muted),
            ),
          ),
        ]),
        if (!art.isOwner)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Row(spacing: 8, children: [
              Expanded(child: Button('Buy now', wide: true, onTap: () => requireLogin(context, ref, () => requireAdult(context, ref, () => context.open('/checkout?listing=${selected.id}'))))),
              Expanded(child: Button('Add to cart', wide: true, kind: Btn.soft, busy: _adding, onTap: () => requireLogin(context, ref, () => _addToCart(selected.id)))),
              DecoratedBox(decoration: BoxDecoration(color: c.surface, shape: BoxShape.circle, boxShadow: c.softShadow), child: Padding(padding: const EdgeInsets.all(5), child: save)),
            ]),
          ),
      ],
    ]);
  }

  Widget _format(BuildContext context, Listing l, bool on) {
    final c = context.c;
    final note = !l.available ? 'Sold out' : '${l.details ?? ''}${l.remaining != null && l.type == 'PRINT' ? ' · ${l.remaining} left' : ''}';
    return Opacity(
      opacity: l.available ? 1 : 0.5,
      child: Tap(
        selected: on,
        radius: 16,
        onTap: l.available ? () => widget.onSelect(l.id) : null,
        builder: (context, hover, _) => AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          padding: EdgeInsets.symmetric(horizontal: on ? 15 : 16, vertical: on ? 11 : 12),
          decoration: BoxDecoration(
            color: on ? c.primarySoft : c.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: on ? c.main : (hover ? c.main.withValues(alpha: 0.5) : c.line), width: on ? 2 : 1),
            boxShadow: c.softShadow,
          ),
          child: Row(spacing: 12, children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(l.name, style: context.text(14, weight: 700)),
                if (note.isNotEmpty) Text(note, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
              ]),
            ),
            Text(money(l.priceCents), style: context.text(16, weight: 700)),
          ]),
        ),
        child: const SizedBox(),
      ),
    );
  }
}
