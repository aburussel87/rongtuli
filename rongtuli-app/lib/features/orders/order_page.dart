import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/save_file.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/small_picture.dart';
import '../../widgets/ui/ui.dart';
import '../disputes/support_cases.dart';
import '../protect/protect_note.dart';
import '../studio/studio_body.dart';
import 'data.dart';
import 'order_actions.dart';
import 'order_sidebar.dart';

/// One order, seen by the buyer (/orders/:id) or the seller (/studio/orders/:id).
class OrderPage extends ConsumerWidget {
  const OrderPage(this.id, {super.key, required this.selling});
  final String id;
  final bool selling;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    Future<void> again() => ref.refresh(orderProvider(id).future);
    final order = Loaded(ref.watch(orderProvider(id)), retry: () => ref.invalidate(orderProvider(id)), builder: (Order o) => _order(context, ref, o));
    return selling ? StudioBody(title: null, onRefresh: again, slivers: [SliverToBoxAdapter(child: order)]) : PageBody.of(onRefresh: again, child: order);
  }

  Widget _order(BuildContext context, WidgetRef ref, Order o) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        BackLink(selling ? 'Orders' : 'My orders', to: selling ? '/studio/orders' : '/orders'),
        TitleRow(title: 'Order #${o.number}', under: Text('Placed ${dateText(o.createdAt)}', style: context.text(14, colour: context.c.muted)), state: orderPill(o, selling: selling)),
        if (o.isPhysical) _Progress(o.status),
        const SizedBox(height: 24),
        TwoColumns(
          main: Stacked(gap: 24, [
            Panel(children: [for (final i in o.items) _item(context, ref, o, i)]),
            ?_protect(o),
            if (OrderActions.any(o)) OrderActions(o, selling: selling),
            if (o.review case final r?) ReviewPanel(r),
            if (o.cases.isNotEmpty) SupportCases(o.cases),
          ]),
          side: OrderSidebar(o, selling: selling),
        ),
      ]);

  Widget _item(BuildContext context, WidgetRef ref, Order o, OrderItem i) {
    final c = context.c;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
      SmallPicture(i.imageUrl, size: 80),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (i.slug != null) TextLink(i.title, size: 16, weight: 700, colour: c.ink, onTap: () => context.open('/art/${i.slug}')) else Text(i.title, style: context.text(16, weight: 700)),
          Text('${i.listing}${i.quantity > 1 ? ' × ${i.quantity}' : ''}', style: context.text(14, colour: c.muted)),
          Text(money(i.unitPriceCents * i.quantity), style: context.text(14, weight: 600)),
          if (!selling && i.type == 'DIGITAL' && i.artworkId != null && !o.isUndone)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Button('Download full-size file', small: true, icon: const Ico(TIcons.download, size: 15), onTap: () => download(ref, '/artworks/${i.artworkId}/download', fallback: i.title)),
            ),
        ]),
      ),
    ]);
  }

  /// Where the buyer's money is right now. Nothing once it is released or refunded.
  Widget? _protect(Order o) {
    if (!const ['PAID', 'SHIPPED', 'DELIVERED'].contains(o.status)) return null;
    if (o.cases.any((d) => d.status == 'OPEN')) return const ProtectNote('The payment stays held until the open case is decided.');
    final silent = o.autoConfirmAt == null ? '' : ' Without an answer it counts as confirmed on ${dateText(o.autoConfirmAt)}.';
    if (!selling) return ProtectNote('We hold your payment until you confirm that everything is as agreed.$silent');
    return ProtectNote(o.status == 'DELIVERED'
        ? 'The payment is released to you when the buyer confirms.$silent'
        : 'The buyer has paid and we hold the money. Mark the order as delivered when it arrives; it is released to you when the buyer confirms.');
  }
}

/// What the buyer wrote.
class ReviewPanel extends StatelessWidget {
  const ReviewPanel(this.review, {super.key});
  final GivenReview review;

  @override
  Widget build(BuildContext context) => Panel(title: 'Review', small: true, gap: 6, children: [
        Align(alignment: Alignment.centerLeft, child: Stars(review.rating)),
        Text(review.body, style: context.text(14, colour: context.c.ink2)),
      ]);
}

/// Paid → Shipped → Delivered → Confirmed. Nothing for cancelled or refunded orders.
class _Progress extends StatelessWidget {
  const _Progress(this.status);
  final String status;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final at = const ['PAID', 'SHIPPED', 'DELIVERED', 'COMPLETED'].indexOf(status);
    if (at < 0) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 20),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
        for (final (i, label) in const ['Paid and held', 'Shipped', 'Delivered', 'Confirmed'].indexed)
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 6, children: [
              Container(height: 6, decoration: BoxDecoration(color: i <= at ? c.main : c.surface2, borderRadius: BorderRadius.circular(3))),
              Text(label, style: context.text(12, weight: i == at ? 700 : 400, colour: i == at ? c.ink : c.muted)),
            ]),
          ),
      ]),
    );
  }
}
