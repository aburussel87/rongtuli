import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'data/json.dart';
import 'providers.dart';

/// Who lets uploads through: nobody (public at once), our team, or an AI check with our team behind it.
enum ArtworkCheck { auto, staff, ai }

typedef SiteSettings = ({String? announcement, ArtworkCheck artworkCheck});

final siteSettingsProvider = FutureProvider<SiteSettings>((ref) async {
  final j = await ref.fetch<Json>('/settings');
  return (
    announcement: j['announcement'] as String?,
    artworkCheck: switch (j['artworkCheck']) { 'STAFF' => ArtworkCheck.staff, 'AI' => ArtworkCheck.ai, _ => ArtworkCheck.auto },
  );
});
