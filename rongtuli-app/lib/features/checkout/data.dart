import '../../core/data/json.dart';
import '../../core/pricing.dart';

class QuoteItem {
  QuoteItem.fromJson(Json j)
      : name = j['name'] as String,
        quantity = j['quantity'] as int,
        priceCents = j['priceCents'] as int,
        ownership = j['ownership'] as bool? ?? false,
        title = (j['artwork'] as Json)['title'] as String,
        imageUrl = (j['artwork'] as Json)['imageUrl'] as String?,
        artist = (j['artist'] as Json)['displayName'] as String;

  final String name, title, artist;
  final String? imageUrl;
  final int quantity, priceCents;

  /// One owner: the seller hands it over after payment.
  final bool ownership;
}

/// What an order costs, worked out by the server.
class Quote {
  Quote.fromJson(Json j)
      : items = listOf(j['items'], QuoteItem.fromJson),
        sellers = (j['sellers'] as List).length,
        protectFee = _fee(j, 'buyerProtectCents'),
        paymentFee = _fee(j, 'buyerPaymentCents'),
        discount = maybe(j['discount'], (d) => (code: d['code'] as String, percentOff: d['percentOff'] as num)),
        needsShipping = j['needsShipping'] as bool,
        subtotalCents = j['subtotalCents'] as int,
        shippingCents = j['shippingCents'] as int,
        discountCents = j['discountCents'] as int,
        totalCents = j['totalCents'] as int;

  /// Added up over the artists in the order, with what it usually is.
  static Cost _fee(Json j, String key) {
    int sum(String fees) => (j['sellers'] as List).fold(0, (n, s) => n + (((s as Json)[fees] as Json?)?[key] as int? ?? 0));
    return Cost(sum('fees'), sum('usualFees'));
  }

  final List<QuoteItem> items;
  final int sellers, subtotalCents, shippingCents, discountCents, totalCents;
  final Cost protectFee, paymentFee;
  final ({String code, num percentOff})? discount;
  final bool needsShipping;
}

const countries = ['United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Netherlands', 'Spain', 'Italy', 'Ireland', 'Nigeria', 'India', 'Bangladesh', 'Japan', 'South Korea', 'Mexico', 'Brazil', 'Other'];
