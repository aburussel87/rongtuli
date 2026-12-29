import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../orders/data.dart';
import 'data.dart';
import 'studio_body.dart';

class DashboardPage extends ConsumerWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => StudioBody(
        title: 'Dashboard',
        onRefresh: () => ref.refresh(studioSummaryProvider.future),
        slivers: [SliverToBoxAdapter(child: Loaded(ref.watch(studioSummaryProvider), loader: const Skeleton.of([Shape.stats, Shape.panels]), retry: () => ref.invalidate(studioSummaryProvider), builder: (StudioSummary d) => _dashboard(context, d)))],
      );

  Widget _dashboard(BuildContext context, StudioSummary d) {
    final stats = [
      Stat('Earned this month', money(d.earnedThisMonthCents)),
      Stat('Held by Tulio', money(d.heldCents)),
      Stat('Waiting to pay out', money(d.pendingPayoutCents)),
      Stat('Orders to ship', '${d.ordersToShip}'),
      Stat('Profile views (30 days)', compact(d.profileViews)),
    ];
    final gap = context.isWide ? 16.0 : 12.0;
    return Stacked(gap: 24, [
      if (context.hasRail) Grid(columns: 5, gap: gap, children: stats) else Stacked(gap: gap, [Grid(columns: 2, gap: gap, children: stats.sublist(0, 4)), stats.last]),
      if (d.published + d.waiting == 0)
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: context.c.primarySoft.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(cardRadius)),
          child: Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 16, runSpacing: 12, children: [
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Post your first piece', style: context.text(16, weight: 700)),
              Text(d.drafts > 0 ? 'You have ${count(d.drafts, 'draft')} waiting.' : 'Upload a work to start building your audience.', style: context.text(14, colour: context.c.ink2)),
            ]),
            Button(d.drafts > 0 ? 'Finish a draft' : 'Upload art', onTap: () => d.drafts > 0 ? context.go('/studio/artworks') : context.open('/upload')),
          ]),
        ),
      TwoColumns(
        split: context.hasRail,
        sideWidth: 380,
        main: _RecentOrders(d.orders),
        side: Stacked(gap: 24, [
          _CommissionsPanel(d),
          if (!d.adultConfirmed) const Note("Selling and commissions need you to confirm you're 18 or older. We'll ask when you first list something.", tone: Tone.warn),
        ]),
      ),
    ]);
  }
}

class _RecentOrders extends StatelessWidget {
  const _RecentOrders(this.orders);
  final List<RecentOrder> orders;

  @override
  Widget build(BuildContext context) => Panel(children: [
        Row(children: [Expanded(child: Text('Recent orders', style: context.title(20))), TextLink('See all', onTap: () => context.go('/studio/orders'))]),
        if (orders.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: Text('No orders yet. When someone buys your work it appears here.', textAlign: TextAlign.center, style: context.text(14, colour: context.c.muted)),
          )
        else
          Ledger(boxed: false, heads: const ['Item', 'Buyer', 'Date', 'Total', 'Status'], lines: [
            for (final o in orders)
              LedgerLine(title: o.title, under: o.under, facts: [o.buyer ?? '—', dateText(o.createdAt), money(o.totalCents)], state: statusPill(o.status, o.transfer, selling: true), onTap: () => context.open('/studio/orders/${o.id}')),
          ]),
      ]);
}

/// The open/closed switch and the requests waiting for a reply.
class _CommissionsPanel extends ConsumerStatefulWidget {
  const _CommissionsPanel(this.d);
  final StudioSummary d;

  @override
  ConsumerState<_CommissionsPanel> createState() => _CommissionsPanelState();
}

class _CommissionsPanelState extends ConsumerState<_CommissionsPanel> with Acting {
  Future<void> _set(bool open) => act(done: open ? 'You are now open for commissions' : 'Commissions closed', changes: ['commissions'], () async {
        await ref.read(apiProvider).patch<Json>('/me/profile', {'commissionsOpen': open});
        await ref.read(sessionProvider.notifier).refresh();
      });

  @override
  Widget build(BuildContext context) {
    final (c, d, own) = (context.c, widget.d, widget.d.commissions);
    return Panel(gap: 12, children: [
      Row(spacing: 12, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 2, children: [
            Text('Commissions', style: context.title(20)),
            Text('${own.inProgress} in progress · ${own.slotsOpen} of ${own.slots} slots open', style: context.text(14, colour: c.muted)),
            Text(own.open ? 'Taking commissions' : 'Closed to new requests', style: context.text(12, weight: 600, colour: own.open ? c.goodText : c.muted)),
          ]),
        ),
        Toggle(label: 'Taking commissions', on: own.open, onChanged: busy ? null : (open) => open ? requireAdult(context, ref, () => _set(true)) : _set(false)),
      ]),
      Row(spacing: 8, children: [Text('New requests', style: context.text(14, weight: 700)), if (d.newRequests > 0) Pill('${d.newRequests}', tone: Tone.warn)]),
      if (d.requests.isEmpty) Text('No requests waiting.', style: context.text(14, colour: c.muted)),
      for (final r in d.requests)
        Tap(
          label: r.title,
          onTap: () => context.open('/commissions/${r.id}'),
          child: Row(spacing: 12, children: [
            if (r.buyer case final b?) Avatar(name: b.displayName, username: b.username, url: b.avatarUrl, size: 36),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(r.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 600)),
                Text('${r.buyer?.displayName ?? 'Deleted account'} · ${r.budgetCents != null ? 'budget ${money(r.budgetCents)}' : 'from ${money(r.startingPriceCents)}'} · ${timeAgo(r.createdAt)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
              ]),
            ),
            r.status == 'REQUESTED' ? const Pill('Reply', tone: Tone.warn) : const Pill('Quoted', tone: Tone.info),
          ]),
        ),
      Button('Packages and all commissions', small: true, kind: Btn.soft, wide: true, onTap: () => context.go('/studio/commissions')),
    ]);
  }
}
