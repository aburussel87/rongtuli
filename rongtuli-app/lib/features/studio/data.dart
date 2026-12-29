import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/providers.dart';
import '../artworks/models.dart';
import '../orders/data.dart';

typedef RecentOrder = ({String id, String status, String? transfer, int totalCents, DateTime createdAt, String? buyer, String title, String under});
typedef WaitingRequest = ({String id, String title, String status, int startingPriceCents, int? budgetCents, DateTime createdAt, Author? buyer});

class StudioSummary {
  StudioSummary.fromJson(Json j)
      : earnedThisMonthCents = j['earnedThisMonthCents'] as int,
        pendingPayoutCents = j['pendingPayoutCents'] as int,
        heldCents = j['heldCents'] as int? ?? 0,
        ordersToShip = j['ordersToShip'] as int,
        newRequests = j['newCommissionRequests'] as int,
        profileViews = j['profileViews30d'] as int,
        orders = listOf(j['recentOrders'], _order),
        requests = listOf(
            j['commissionRequests'],
            (c) => (
                  id: c['id'] as String,
                  title: c['title'] as String,
                  status: c['status'] as String,
                  startingPriceCents: c['startingPriceCents'] as int,
                  budgetCents: c['budgetCents'] as int?,
                  createdAt: dateOf(c['createdAt'])!,
                  buyer: maybe(c['buyer'], authorOf),
                )),
        commissions = (
          open: (j['commissions'] as Json)['open'] as bool,
          inProgress: (j['commissions'] as Json)['inProgress'] as int,
          slots: (j['commissions'] as Json)['slots'] as int,
          slotsOpen: (j['commissions'] as Json)['slotsOpen'] as int,
        ),
        adultConfirmed = j['adultConfirmed'] as bool? ?? true,
        waiting = (j['artworks'] as Json)['PENDING'] as int? ?? 0,
        published = (j['artworks'] as Json)['PUBLISHED'] as int? ?? 0,
        drafts = (j['artworks'] as Json)['DRAFT'] as int? ?? 0;

  static RecentOrder _order(Json o) {
    final items = (o['items'] as List).cast<Json>();
    return (
      id: o['id'] as String,
      status: o['status'] as String,
      transfer: (o['transfer'] as Json?)?['status'] as String?,
      totalCents: o['totalCents'] as int,
      createdAt: dateOf(o['createdAt'])!,
      buyer: (o['buyer'] as Json?)?['displayName'] as String?,
      title: items.firstOrNull?['artworkTitle'] as String? ?? 'Order',
      under: '${items.firstOrNull?['listingName'] ?? ''}${items.length > 1 ? ' + ${items.length - 1} more' : ''}',
    );
  }

  /// `heldCents`: paid by buyers and held until they confirm.
  final int earnedThisMonthCents, pendingPayoutCents, heldCents, ordersToShip, newRequests, profileViews, published, waiting, drafts;
  final List<RecentOrder> orders;
  final List<WaitingRequest> requests;
  final ({bool open, int inProgress, int slots, int slotsOpen}) commissions;
  final bool adultConfirmed;
}

final studioSummaryProvider = FutureProvider.autoDispose<StudioSummary>((ref) async => StudioSummary.fromJson(await ref.fetch('/studio/summary', topics: ['orders', 'commissions', 'payouts', 'artworks'])));

final salesProvider = AsyncNotifierProvider.autoDispose
    .family<PagedNotifier<Order>, Paged<Order>, ({String status, String q})>((f) => PagedNotifier('/studio/orders', {'status': f.status, 'q': f.q, 'limit': 20}, Order.fromJson, (o) => o.id, topics: const ['orders']));

/// My own artworks. `status`: PUBLISHED, PENDING, DRAFT, REMOVED or empty for all.
final myArtworksProvider = AsyncNotifierProvider.autoDispose
    .family<PagedNotifier<ArtworkCard>, Paged<ArtworkCard>, String>((status) => PagedNotifier('/me/artworks', {'status': status, 'limit': 24}, ArtworkCard.fromJson, (a) => a.id, topics: const ['artworks', 'plan']));

class Payout {
  Payout.fromJson(Json j)
      : id = j['id'] as String,
        path = j['orderId'] != null ? '/studio/orders/${j['orderId']}' : (j['commissionId'] != null ? '/commissions/${j['commissionId']}' : null),
        amountCents = j['amountCents'] as int,
        feeCents = j['feeCents'] as int? ?? 0,
        description = j['description'] as String,
        status = j['status'] as String,
        at = dateOf(j['paidAt'] ?? j['availableAt']);

  final String id, description, status;
  final String? path;
  final int amountCents, feeCents;
  final DateTime? at;
}

/// Its first page also has the totals: `totals` by status and `heldCents`.
final payoutsProvider = AsyncNotifierProvider.autoDispose<PagedNotifier<Payout>, Paged<Payout>>(() => PagedNotifier('/studio/payouts', {'limit': 20}, Payout.fromJson, (p) => p.id, topics: const ['payouts', 'orders', 'commissions']));

typedef CommissionProfile = ({String username, bool open, int slots, int replyDays});

final commissionProfileProvider = FutureProvider.autoDispose<CommissionProfile>((ref) async {
  final j = await ref.fetch<Json>('/me/profile', topics: ['commissions']);
  return (username: j['username'] as String, open: j['commissionsOpen'] as bool, slots: j['commissionSlots'] as int, replyDays: j['commissionReplyDays'] as int);
});

typedef MyPackage = ({String id, String name, String description, int priceCents, int days, bool active});

final myPackagesProvider = FutureProvider.autoDispose<List<MyPackage>>((ref) async => listOf(
    await ref.fetch<List>('/me/commission-packages', topics: ['commissions']),
    (p) => (id: p['id'] as String, name: p['name'] as String, description: p['description'] as String? ?? '', priceCents: p['priceCents'] as int, days: p['turnaroundDays'] as int, active: p['isActive'] as bool? ?? true)));
