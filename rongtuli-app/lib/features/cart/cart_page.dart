import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import 'cart_item_row.dart';
import 'data.dart';

class CartPage extends ConsumerStatefulWidget {
  const CartPage({super.key});

  @override
  ConsumerState<CartPage> createState() => _CartPageState();
}

class _CartPageState extends ConsumerState<CartPage> with Acting {
  Future<void> _set(CartItem i, int quantity) => act(what: i.id, changes: ['cart'], () => ref.read(apiProvider).patch<Object?>('/cart/${i.id}', {'quantity': quantity}));
  Future<void> _remove(CartItem i) => act(what: i.id, changes: ['cart'], () => ref.read(apiProvider).delete<Object?>('/cart/${i.id}'));

  @override
  Widget build(BuildContext context) => PageBody.of(
        onRefresh: () => ref.refresh(cartProvider.future),
        child: Stacked(gap: 0, [
          const PageHeader(title: 'Your cart'),
          Loaded(
            ref.watch(cartProvider),
            loader: const Skeleton(Shape.basket),
            retry: () => ref.invalidate(cartProvider),
            builder: (Cart cart) => cart.items.isEmpty
                ? Empty(title: 'Your cart is empty', body: 'Paintings, prints and digital originals you add will wait here.', action: Button('Explore art', onTap: () => context.open('/explore')))
                : TwoColumns(
                    main: Stacked(gap: 12, [for (final i in cart.items) CartItemRow(i, busy: doing(i.id), onQuantity: (n) => _set(i, n), onRemove: () => _remove(i))]),
                    side: _summary(context, cart),
                  ),
          ),
        ]),
      );

  Widget _summary(BuildContext context, Cart cart) {
    final c = context.c;
    final any = cart.items.any((i) => i.available);
    return Panel(title: 'Summary', gap: 8, children: [
      Fact('Items', money(cart.subtotalCents)),
      Fact('Shipping', cart.shippingCents > 0 ? money(cart.shippingCents) : 'Free'),
      Fact('Total', money(cart.subtotalCents + cart.shippingCents), total: true),
      Text('Discount codes can be added at checkout.', style: context.text(12, colour: c.muted)),
      Button('Checkout', wide: true, height: 48, onTap: any ? () => requireAdult(context, ref, () => context.open('/checkout')) : null),
      if (!any) Text('Remove unavailable items to continue.', textAlign: TextAlign.center, style: context.text(12, colour: c.badText)),
    ]);
  }
}
