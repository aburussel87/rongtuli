import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/data/json.dart';
import '../../../core/live/topics.dart';
import '../../../core/providers.dart';
import 'freshness.dart';
import 'models.dart';
import 'presence.dart';
import 'thread.dart' show keepReceipts;

/// My chats, the newest first, kept current in place by the live connection.
class ConversationsNotifier extends AsyncNotifier<List<Conversation>> {
  @override
  Future<List<Conversation>> build() async {
    ref.listen(topicProvider('messages'), (_, _) => refresh());
    return _read(await ref.fetch<List<dynamic>>('/conversations'));
  }

  List<Conversation> _read(List<dynamic> json) {
    final list = listOf(json, Conversation.fromJson);
    if (ref.mounted) ref.read(presenceProvider.notifier).seed(list.expand((c) => c.people));
    return list;
  }

  final _fresh = Freshness();

  Future<void> refresh() async {
    if (!state.hasValue) return ref.invalidateSelf();
    try {
      final json = await _fresh.load(() => ref.read(apiProvider).get<List<dynamic>>('/conversations'));
      if (!ref.mounted || json == null) return;
      final list = _read(json);
      final shown = {for (final c in state.value ?? const <Conversation>[]) c.id: c.people};
      state = AsyncData([for (final c in list) c.copyWith(people: keepReceipts(c.people, shown[c.id]))]);
    } catch (_) {
      // What is shown stays; the next change or connection tries again.
    }
  }

  void _edit(String id, Conversation Function(Conversation) change) {
    _fresh.changed();
    if (state.value case final list?) state = AsyncData([for (final c in list) c.id == id ? change(c) : c]);
  }

  void put(String id, Message m, {required bool seen}) {
    final list = state.value;
    if (list == null) return;
    final chat = list.where((c) => c.id == id).firstOrNull;
    // A brand-new chat isn't in the list yet.
    if (chat == null) {
      refresh();
      return;
    }
    // Already there, or older than what we show.
    if (chat.last case final last? when last.id == m.id || last.createdAt.isAfter(m.createdAt)) return;
    final next = chat.copyWith(last: (id: m.id, body: m.preview, isSystem: m.isSystem, senderId: m.sender?.id, createdAt: m.createdAt), unread: seen ? 0 : chat.unread + 1);
    _fresh.changed();
    state = AsyncData([next, ...list.where((c) => c.id != id)]);
  }

  void edited(String id, String messageId, String body) => _edit(id, (c) {
        final last = c.last;
        return last?.id == messageId ? c.copyWith(last: (id: messageId, body: body, isSystem: last!.isSystem, senderId: last.senderId, createdAt: last.createdAt)) : c;
      });

  void receipt(String id, String userId, {DateTime? read, DateTime? delivered}) =>
      _edit(id, (c) => c.copyWith(people: [for (final p in c.people) p.id == userId ? p.moved(read: read, delivered: delivered) : p]));

  void markRead(String id) {
    if (state.value?.any((c) => c.id == id && c.unread > 0) ?? false) _edit(id, (c) => c.copyWith(unread: 0));
  }
}

final conversationsProvider = AsyncNotifierProvider.autoDispose<ConversationsNotifier, List<Conversation>>(ConversationsNotifier.new);
