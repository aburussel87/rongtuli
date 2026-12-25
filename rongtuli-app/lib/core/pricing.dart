import 'dart:async';
import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'bd_time.dart';
import 'data/json.dart';
import 'money.dart';
import 'providers.dart';

/// Everything that can cost something. Money in paisa, fees in hundredths of a percent.
enum Charge {
  monthly('monthlyCents'),
  artworkDay('artworkDayCents'),
  profileDay('profileDayCents'),
  jobDay('jobDayCents'),
  adDay('adDayCents'),
  protectFee('protectFeeBps'),
  paymentFee('paymentFeeBps'),
  credits('creditsPerApplication');

  const Charge(this.key);
  final String key;
}

/// What something costs now (0: free) and the higher price to cross out beside it (0: none).
class Cost {
  /// `was` only counts when it is more.
  const Cost(this.now, [int was = 0]) : was = was > now ? was : 0;
  final int now, was;
}

/// What staff set in the admin panel.
class Pricing {
  Pricing.fromJson(Json j)
      : _now = _charges(j),
        _regular = _charges(j['regular'] as Json? ?? j),
        _compare = _charges(j['compare'] as Json? ?? const {}),
        freeArtworks = j['freeArtworks'] as int? ?? 5,
        buyerPaysProtect = (j['protectFeePayer'] ?? 'BUYER') == 'BUYER',
        buyerPaysPayment = (j['paymentFeePayer'] ?? 'BUYER') == 'BUYER',
        autoConfirmDays = j['autoConfirmDays'] as int? ?? 7,
        evidenceDays = j['evidenceDays'] as int? ?? 3,
        decisionDays = j['decisionDays'] as int? ?? 7,
        graceDays = j['graceDays'] as int? ?? 0,
        freeFrom = dateOf(j['freeFrom']),
        freeUntil = dateOf(j['freeUntil']),
        isFree = j['isFree'] as bool? ?? false;

  static Map<Charge, int> _charges(Json j) => {for (final c in Charge.values) c: j[c.key] as int? ?? 0};

  final Map<Charge, int> _now, _regular, _compare;

  /// Artworks someone can have without a paid plan.
  final int freeArtworks;
  final bool buyerPaysProtect, buyerPaysPayment, isFree;
  final int autoConfirmDays, evidenceDays, decisionDays, graceDays;

  /// The free period.
  final DateTime? freeFrom, freeUntil;

  Cost cost(Charge c) => Cost(_now[c]!, math.max(_compare[c]!, _regular[c]!));

  /// Outside the free period, with a price to compare it to when there is one.
  Cost usual(Charge c) => Cost(_regular[c]!, _compare[c]!);

  static String _insteadOf(Cost cost, String Function(int) show) => cost.was > 0 ? ', instead of ${show(cost.was)}' : '';

  /// The artist plan's price in a few words.
  String get planPrice {
    final month = usual(Charge.monthly);
    if (month.now == 0) return 'free right now';
    final price = '${money(month.now)} a month${_insteadOf(month, money)}';
    return isFree && freeUntil != null ? 'free until ${bdTime(freeUntil!)}, then $price' : price;
  }

  /// The fees on a sale in one or two sentences.
  String get feeSentence {
    String payer(bool buyer) => buyer ? 'paid by the buyer' : 'taken from the seller’s money';
    String? fee(Charge c, String name, bool buyer) {
      final cost = usual(c);
      return cost.now == 0 ? null : '$name of ${percent(cost.now)}${_insteadOf(cost, percent)}, ${payer(buyer)}';
    }

    final fees = [fee(Charge.protectFee, 'a Tulio Protect fee', buyerPaysProtect), fee(Charge.paymentFee, 'the payment provider’s fee', buyerPaysPayment)].nonNulls;
    if (fees.isEmpty) return 'There are no fees on sales right now.';
    if (isFree && freeUntil != null) return 'There are no fees on sales until ${bdTime(freeUntil!)}. After that each sale has ${fees.join(', and ')}.';
    return 'Each sale has ${fees.join(', and ')}.';
  }

  /// Time until the free period next starts or ends, or null when nothing is coming.
  Duration? get untilNextChange {
    final now = DateTime.now();
    final next = [freeFrom, freeUntil].nonNulls.where((t) => t.isAfter(now)).map((t) => t.difference(now));
    return next.isEmpty ? null : next.reduce((a, b) => a < b ? a : b);
  }
}

/// 550 → "5.5%"
String percent(int bps) => '${(bps / 100).toStringAsFixed(2).replaceFirst(RegExp(r'\.?0+$'), '')}%';

/// New prices as the live connection brings them, so nobody has to ask for them.
class LivePrices extends Notifier<Json?> {
  @override
  Json? build() => null;
  void set(Json? prices) => state = prices;
}

final livePricesProvider = NotifierProvider<LivePrices, Json?>(LivePrices.new);

/// The current prices and deadlines. Load again the moment the free period starts or ends.
final pricingProvider = FutureProvider.autoDispose<Pricing>((ref) async {
  final live = ref.watch(livePricesProvider);
  final prices = Pricing.fromJson(live ?? await ref.fetch<Json>('/pricing', topics: ['prices']));
  if (!ref.mounted) return prices;
  if (prices.untilNextChange case final wait?) {
    const most = Duration(hours: 1);
    final timer = Timer(wait < most ? wait + const Duration(milliseconds: 500) : most, () {
      if (ref.mounted) {
        ref.read(livePricesProvider.notifier).set(null);
        ref.invalidateSelf();
      }
    });
    ref.onDispose(timer.cancel);
  }
  return prices;
});
