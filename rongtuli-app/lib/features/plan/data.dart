import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/pricing.dart';
import '../../core/providers.dart';

class Plan {
  Plan.fromJson(Json j)
      : status = j['status'] as String,
        until = dateOf(j['until']),
        dueAt = dateOf(j['dueAt']),
        cancelled = j['cancelled'] as bool? ?? false,
        monthlyCents = j['monthlyCents'] as int,
        _compare = j['compareCents'] as int? ?? 0,
        canPay = j['canPay'] as bool? ?? false,
        freeArtworks = j['freeArtworks'] as int,
        artworks = j['artworks'] as int,
        hidden = j['hidden'] as int,
        canChoose = j['canChoose'] as bool? ?? false,
        payments = listOf(j['payments'], (p) => (amountCents: p['amountCents'] as int, from: dateOf(p['periodStart']), to: dateOf(p['periodEnd'])));

  /// FREE: everyone has it for nothing. ACTIVE: paid. GRACE: payment due. BASIC: the free plan.
  final String status;
  final DateTime? until, dueAt;

  /// `canChoose`: I can still choose which artworks stay.
  final bool cancelled, canPay, canChoose;

  /// How many artworks the free plan has room for, how many I have, and how many are hidden because of it.
  final int monthlyCents, _compare, freeArtworks, artworks, hidden;
  final List<({int amountCents, DateTime? from, DateTime? to})> payments;

  Cost get price => Cost(status == 'FREE' ? 0 : monthlyCents, math.max(_compare, monthlyCents));
  bool get isFull => status == 'BASIC' && artworks >= freeArtworks;
}

typedef CreditPack = ({String id, int credits, Cost price});
typedef CreditEntry = ({int delta, String reason, DateTime createdAt, String? jobId, String? jobTitle});
typedef Credits = ({int balance, List<CreditPack> packs, List<CreditEntry> entries});

final planProvider = FutureProvider.autoDispose<Plan>((ref) async => Plan.fromJson(await ref.fetch('/plan', topics: ['plan', 'prices'])));

final creditsProvider = FutureProvider.autoDispose<Credits>((ref) async {
  final j = await ref.fetch<Json>('/credits', topics: ['plan', 'prices']);
  return (
    balance: j['balance'] as int,
    packs: listOf(j['packs'], (p) => (id: p['id'] as String, credits: p['credits'] as int, price: Cost(p['priceCents'] as int, p['compareCents'] as int? ?? 0))),
    entries: listOf(j['entries'], (e) => (delta: e['delta'] as int, reason: e['reason'] as String, createdAt: dateOf(e['createdAt'])!, jobId: (e['job'] as Json?)?['id'] as String?, jobTitle: (e['job'] as Json?)?['title'] as String?)),
  );
});

/// What the artist plan covers. Shown on the Pricing page and in the studio.
const included = ['Your artist page', 'Unlimited uploads', 'Selling originals, prints and downloads', 'Commissions', 'Tulio Protect on every sale', 'Applying on the jobs board'];
