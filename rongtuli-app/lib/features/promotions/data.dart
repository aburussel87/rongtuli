import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../widgets/ui/pill.dart';

/// One of my own promotions.
class Promotion {
  Promotion.fromJson(Json j)
      : id = j['id'] as String,
        name = ((j['artwork'] as Json?)?['title'] ?? (j['job'] as Json?)?['title'] ?? j['headline'] ?? 'Your profile') as String,
        _status = j['status'] as String,
        days = j['days'] as int,
        totalCents = j['totalCents'] as int,
        refundCents = j['refundCents'] as int? ?? 0,
        startsAt = dateOf(j['startsAt']),
        endsAt = dateOf(j['endsAt']),
        views = j['views'] as int? ?? 0,
        clicks = j['clicks'] as int? ?? 0,
        staffNote = j['staffNote'] as String?;

  final String id, name, _status;
  final int days, totalCents, refundCents, views, clicks;
  final DateTime? startsAt, endsAt;
  final String? staffNote;

  bool get isRunning => _status == 'ACTIVE' && (endsAt?.isAfter(DateTime.now()) ?? false);

  Pill get pill => switch (_status) {
        'REVIEW' => const Pill('In review', tone: Tone.warn),
        'REJECTED' => const Pill('Not approved', tone: Tone.bad),
        'REMOVED' => const Pill('Removed', tone: Tone.bad),
        _ => isRunning ? const Pill('Running', tone: Tone.good) : const Pill('Finished'),
      };
}

final myPromotionsProvider = FutureProvider.autoDispose<List<Promotion>>((ref) async => listOf(await ref.fetch<List>('/promotions/mine', topics: ['promotions']), Promotion.fromJson));
