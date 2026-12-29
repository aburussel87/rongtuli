import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/providers.dart';
import '../../widgets/ui/pill.dart';
import '../address/data.dart';
import '../artworks/models.dart';
import '../disputes/data.dart';

class OrderItem {
  OrderItem.fromJson(Json j)
      : id = j['id'] as String,
        artworkId = j['artworkId'] as String?,
        slug = j['artworkSlug'] as String?,
        title = j['artworkTitle'] as String,
        listing = j['listingName'] as String,
        type = j['type'] as String,
        imageUrl = j['imageUrl'] as String?,
        unitPriceCents = j['unitPriceCents'] as int,
        quantity = j['quantity'] as int;

  final String id, title, listing, type;
  final String? artworkId, slug, imageUrl;
  final int unitPriceCents, quantity;
}

typedef GivenReview = ({num rating, String body});
GivenReview givenReview(Json j) => (rating: j['rating'] as num, body: j['body'] as String);

/// A digital original in an order: its owner changes instead of anything being sent.
class TransferLink {
  TransferLink.fromJson(Json j)
      : id = j['id'] as String,
        status = j['status'] as String,
        artworkId = j['artworkId'] as String,
        buyerHasKeys = j['buyerHasKeys'] as bool,
        sendAgain = j['sendAgain'] as bool;

  /// WAITING, OFFERED, ACCEPTED, CANCELLED or RETURNED.
  final String id, status, artworkId;
  final bool buyerHasKeys, sendAgain;
}

class Order {
  Order.fromJson(Json j)
      : id = j['id'] as String,
        code = j['code'] as String,
        status = j['status'] as String,
        subtotalCents = j['subtotalCents'] as int,
        discountCents = j['discountCents'] as int,
        shippingCents = j['shippingCents'] as int,
        totalCents = j['totalCents'] as int,
        refundCents = j['refundCents'] as int? ?? 0,
        buyerFeeCents = j['buyerFeeCents'] as int? ?? 0,
        platformFeeCents = j['platformFeeCents'] as int? ?? 0,
        payoutCents = j['payoutCents'] as int? ?? 0,
        contactEmail = j['contactEmail'] as String? ?? '',
        shipName = j['shipName'] as String?,
        shipLines = [j['shipStreet'] as String?, [j['shipCity'], j['shipPostcode']].nonNulls.join(' '), j['shipCountry'] as String?].nonNulls.where((line) => line.isNotEmpty).toList(),
        shipPin = Place.maybeOf(j['shipPlace'])?.pin,
        carrier = j['carrier'] as String?,
        trackingNumber = j['trackingNumber'] as String?,
        shippedAt = dateOf(j['shippedAt']),
        autoConfirmAt = dateOf(j['autoConfirmAt']),
        createdAt = dateOf(j['createdAt'])!,
        buyer = maybe(j['buyer'], authorOf),
        seller = maybe(j['seller'], authorOf),
        items = listOf(j['items'], OrderItem.fromJson),
        review = listOf(j['reviews'], givenReview).firstOrNull,
        cases = listOf(j['disputes'], CaseLink.fromJson),
        transfer = maybe(j['transfer'], TransferLink.fromJson),
        canCancel = j['canCancel'] as bool? ?? j['canShip'] as bool? ?? false,
        canReview = j['canReview'] as bool? ?? false,
        canShip = j['canShip'] as bool? ?? false,
        canMarkDelivered = j['canMarkDelivered'] as bool? ?? false,
        canConfirm = j['canConfirm'] as bool? ?? false,
        canDispute = j['canDispute'] as bool? ?? false;

  final String id, status, contactEmail;
  /// T2612290001: T, the day, that day's serial number.
  final String code;
  final int subtotalCents, discountCents, shippingCents, totalCents, refundCents;

  /// Fees charged on top of the price; part of the total.
  final int buyerFeeCents;

  /// Only the seller gets these.
  final int platformFeeCents, payoutCents;
  final String? shipName, carrier, trackingNumber;
  final List<String> shipLines;
  final Point? shipPin;

  /// `autoConfirmAt`: when silence counts as the buyer confirming.
  final DateTime? shippedAt, autoConfirmAt;
  final DateTime createdAt;
  final Author? buyer, seller;
  final List<OrderItem> items;
  final GivenReview? review;
  final List<CaseLink> cases;
  final TransferLink? transfer;
  final bool canCancel, canReview, canShip, canMarkDelivered, canConfirm, canDispute;

  bool get isPhysical => items.any((i) => i.type != 'DIGITAL');
  bool get isUndone => status == 'CANCELLED' || status == 'REFUNDED';
  /// The kind of the first thing in it, and how many more there are.
  String get under => '${items.firstOrNull?.listing ?? ''}${items.length > 1 ? ' + ${items.length - 1} more' : ''}';
  String get title => '${items.firstOrNull?.title ?? 'Order'}${items.length > 1 ? ' + ${items.length - 1} more' : ''}';
}

const _tones = {'PAID': Tone.warn, 'SHIPPED': Tone.info, 'DELIVERED': Tone.good, 'COMPLETED': Tone.good};
const _sellerStatus = {'PAID': 'To ship', 'SHIPPED': 'Shipped', 'DELIVERED': 'Delivered', 'COMPLETED': 'Confirmed', 'CANCELLED': 'Cancelled', 'REFUNDED': 'Refunded'};
const _buyerStatus = {'PAID': 'Paid · preparing', 'SHIPPED': 'On its way', 'DELIVERED': 'Confirm delivery', 'COMPLETED': 'Confirmed', 'CANCELLED': 'Cancelled', 'REFUNDED': 'Refunded'};

/// The buyer waits, the seller acts, so each reads it differently.
Pill orderPill(Order o, {required bool selling}) => statusPill(o.status, o.transfer?.status, selling: selling);

/// `transfer`: where the ownership of a digital original is.
Pill statusPill(String status, String? transfer, {required bool selling}) {
  final words = switch ((transfer, status)) {
    ('WAITING', _) => selling ? 'Hand it over' : 'Paid · waiting for the seller',
    ('OFFERED', _) => selling ? 'Handed over' : 'Accept ownership',
    ('ACCEPTED', 'DELIVERED') => selling ? 'Accepted' : 'Yours · confirm',
    _ => null,
  };
  return Pill(words ?? (selling ? _sellerStatus : _buyerStatus)[status] ?? status, tone: _tones[status] ?? Tone.muted);
}

final ordersProvider = AsyncNotifierProvider.autoDispose<PagedNotifier<Order>, Paged<Order>>(() => PagedNotifier('/orders', {'limit': 20}, Order.fromJson, (o) => o.id, topics: const ['orders']));

final orderProvider = FutureProvider.autoDispose.family<Order, String>((ref, id) async => Order.fromJson(await ref.fetch('/orders/$id', topics: ['orders', 'disputes', 'ownership'])));
