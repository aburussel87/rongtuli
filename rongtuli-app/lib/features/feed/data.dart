import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/paged.dart';
import '../artworks/models.dart';
import 'visit.dart';

class Feed extends PagedNotifier<ArtworkCard> {
  Feed() : super('/feed', const {}, ArtworkCard.fromJson, (a) => a.id);

  @override
  Map<String, dynamic> get params => {'limit': 8, ...ref.read(visitProvider)};

  @override
  Future<Paged<ArtworkCard>> build() {
    ref.watch(visitProvider);
    return super.build();
  }
}

final feedProvider = AsyncNotifierProvider<Feed, Paged<ArtworkCard>>(Feed.new);
