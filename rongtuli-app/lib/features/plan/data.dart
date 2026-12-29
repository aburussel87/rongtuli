import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/bd_time.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/providers.dart';

class Plan {
  Plan.fromJson(Json j)
      : status = j['status'] as String,
        until = dateOf(j['until']),
        dueAt = dateOf(j['dueAt']),
        cancelled = j['cancelled'] as bool? ?? false,
        gift = switch (j['gift']) { final Json g => (from: dateOf(g['from']), until: dateOf(g['until']), daysLeft: g['daysLeft'] as int), _ => null },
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

  /// Free days from Tulio I still have. `from`: when they start, or null while they run.
  final ({DateTime? from, DateTime? until, int daysLeft})? gift;

  /// `canChoose`: I can still choose which artworks stay.
  final bool cancelled, canPay, canChoose;

  /// How many artworks the free plan has room for, how many I have, and how many are hidden because of it.
  final int monthlyCents, _compare, freeArtworks, artworks, hidden;
  final List<({int amountCents, DateTime? from, DateTime? to})> payments;

  /// What the plan costs me and until when, in words.
  String get explained {
    final price = money(monthlyCents);
    if (gift case final gift? when status == 'FREE' || status == 'ACTIVE') {
      return [
        if (status == 'FREE') until != null ? 'Free for everyone until ${bdTime(until!)}.' : 'Everything below is free right now.' else if (gift.from != null) 'Paid until ${dateText(gift.from)}.',
        gift.from != null ? 'Then you have ${count(gift.daysLeft, 'free day')} from Tulio, until ${dateText(gift.until)}.' : 'Free days from Tulio: ${count(gift.daysLeft, 'day')} left, until ${dateText(gift.until)}.',
        if (cancelled) 'You cancelled your plan, so it ends then.' else if (monthlyCents > 0) 'After that it is $price a month.',
      ].join(' ');
    }
    return switch (status) {
      'FREE' => until != null ? 'Free until ${bdTime(until!)}. After that it is $price a month.' : 'Everything below is free right now. We will tell you well before that changes.',
      'ACTIVE' => cancelled ? 'Cancelled. You can keep selling until ${dateText(until)}.' : 'Paid until ${dateText(until)}. The next payment is $price.',
      'GRACE' => 'Your payment of $price was due on ${dateText(dueAt)}. Pay before ${dateText(until)} to keep selling.',
      _ => 'The free plan has room for $freeArtworks artworks, shown and for sale. You have $artworks${hidden > 0 ? ', of which $hidden hidden' : ''}. Pay for unlimited artworks, commissions and job applications.',
    };
  }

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
const included = ['Your artist page', 'Unlimited uploads', 'Selling paintings, prints and digital originals', 'Commissions', 'Tulio Protect on every sale', 'Applying on the jobs board'];
