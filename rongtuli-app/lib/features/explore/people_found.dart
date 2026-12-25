import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../artists/artist_link.dart';

typedef Person = ({String username, String name, String? avatarUrl});

/// Members whose name matches a search, with or without artworks.
final peopleFoundProvider = FutureProvider.autoDispose.family<List<Person>, String>(
  (ref, q) async => q.replaceFirst('@', '').length < 2
      ? const []
      : listOf(await ref.fetch<List<dynamic>>('/people${qs({'q': q})}'), (j) => (username: j['username'] as String, name: j['displayName'] as String, avatarUrl: j['avatarUrl'] as String?)),
);

class PeopleFound extends StatelessWidget {
  const PeopleFound(this.people, {super.key});
  final List<Person> people;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 10, children: [
          Text('People', style: context.text(14, weight: 700)),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            clipBehavior: Clip.none,
            child: Row(spacing: 8, children: [
              for (final p in people)
                SizedBox(width: 224, child: TulioCard(padding: const EdgeInsets.all(12), child: ArtistLink(username: p.username, name: p.name, avatarUrl: p.avatarUrl, note: '@${p.username}', size: 44))),
            ]),
          ),
        ]),
      );
}
