import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/providers.dart';
import 'models.dart';

final artworkProvider = FutureProvider.autoDispose.family<ArtworkDetail, String>((ref, slug) async => ArtworkDetail.fromJson(await ref.fetch('/artworks/$slug', topics: ['artworks'])));

final trendingProvider = FutureProvider.autoDispose<List<ArtworkCard>>((ref) async => listOf(await ref.fetch<List>('/artworks/trending'), ArtworkCard.fromJson));

final savedVersion = NotifierProvider<SavedVersion, int>(SavedVersion.new);

/// Goes up when something is saved or removed, so the Saved page loads again.
class SavedVersion extends Notifier<int> {
  @override
  int build() => 0;
  void changed() => state++;
}

final savedProvider = AsyncNotifierProvider.autoDispose<PagedNotifier<ArtworkCard>, Paged<ArtworkCard>>(() => _Saved());

class _Saved extends PagedNotifier<ArtworkCard> {
  _Saved() : super('/me/saved', const {'limit': 24}, ArtworkCard.fromJson, (a) => a.id);

  @override
  Future<Paged<ArtworkCard>> build() {
    ref.watch(savedVersion);
    return super.build();
  }
}

final commentsProvider = AsyncNotifierProvider.autoDispose
    .family<PagedNotifier<Comment>, Paged<Comment>, String>((artworkId) => PagedNotifier('/artworks/$artworkId/comments', const {'limit': 10}, Comment.fromJson, (c) => c.id));
