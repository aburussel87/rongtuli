import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../artworks/models.dart';
import '../jobs/models.dart';

/// One paid place on a page. Exactly one of artwork, job, profile and ad is set.
class Placement {
  Placement.fromJson(Json j)
      : id = j['id'] as String,
        artwork = maybe(j['artwork'], ArtworkCard.fromJson),
        job = maybe(j['job'], Job.fromJson),
        profile = maybe(j['profile'], ArtistSummary.fromJson),
        ad = maybe(j['ad'], (a) => (company: a['company'] as String, headline: a['headline'] as String, body: a['body'] as String?, linkUrl: a['linkUrl'] as String, imageUrl: a['imageUrl'] as String));

  final String id;
  final ArtworkCard? artwork;
  final Job? job;
  final ArtistSummary? profile;
  final ({String company, String headline, String? body, String linkUrl, String imageUrl})? ad;
}

typedef PlacementQuery = ({String placement, String? q, String? category});

/// They stay the same while the page is open, so nothing jumps around.
final placementsProvider = FutureProvider.autoDispose
    .family<List<Placement>, PlacementQuery>((ref, query) async => listOf(await ref.fetch<List>('/promotions${qs({'placement': query.placement, 'q': query.q, 'category': query.category})}'), Placement.fromJson));

/// Counted for the owner's own figures. Nothing waits for it, and nothing breaks without it.
void countClick(WidgetRef ref, String id) => unawaited(ref.read(apiProvider).post<Object?>('/promotions/$id/click').catchError((_) => null));
