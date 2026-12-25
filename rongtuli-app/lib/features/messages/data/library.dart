import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api.dart';
import '../../../core/data/json.dart';
import '../../../core/providers.dart';
import 'models.dart';

enum LibraryKind { media, files, links }

/// A photo, file or link in "Media, files & links".
class LibraryItem {
  LibraryItem.fromJson(Json j)
      : messageId = j['messageId'] as String,
        createdAt = dateOf(j['createdAt'])!,
        sender = (j['sender'] as Json?)?['displayName'] as String? ?? 'Deleted account',
        file = maybe(j['file'], Attachment.fromJson),
        url = j['url'] as String?;

  final String messageId, sender;
  final DateTime createdAt;
  final Attachment? file;
  final String? url;
}

typedef Library = ({List<LibraryItem> items, String? next, bool failed});

/// Everything of one kind shared in a chat, newest first.
class LibraryNotifier extends AsyncNotifier<Library> {
  LibraryNotifier(this.of);
  final (String chat, LibraryKind kind) of;
  bool _busy = false;

  String _address([String? cursor]) => '/conversations/${of.$1}/library${qs({'kind': of.$2.name, 'cursor': cursor})}';

  @override
  Future<Library> build() async => _read(await ref.fetch<Json>(_address()));

  Library _read(Json j) => (items: listOf(j['items'], LibraryItem.fromJson), next: j['nextCursor'] as String?, failed: false);

  Future<void> loadMore() async {
    final now = state.value;
    if (_busy || now == null || now.next == null) return;
    _busy = true;
    try {
      final page = _read(await ref.read(apiProvider).get<Json>(_address(now.next)));
      if (ref.mounted) state = AsyncData((items: [...now.items, ...page.items], next: page.next, failed: false));
    } catch (_) {
      if (ref.mounted) state = AsyncData((items: now.items, next: now.next, failed: true));
    } finally {
      _busy = false;
    }
  }
}

final libraryProvider = AsyncNotifierProvider.autoDispose.family<LibraryNotifier, Library, (String, LibraryKind)>(LibraryNotifier.new);
