import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/data/json.dart';
import '../../../core/live/live.dart';
import '../../../core/session.dart';
import 'models.dart';
import 'presence.dart';
import 'thread.dart';

/// Chat over the live connection, for as long as the app is open: messages arrive whole and go straight
/// into the open chat and the list, with typing, ticks, reactions and who is here.
final liveChatProvider = Provider<void>((ref) {
  final socket = ref.watch(liveProvider);
  if (socket == null) return;
  final chats = ref.watch(chatChangesProvider);

  void on(String event, void Function(Json) handle) {
    void listener(dynamic e) => handle(_plain(e) as Json);
    socket.on(event, listener);
    ref.onDispose(() => socket.off(event, listener));
  }

  String chat(Json e) => e['conversationId'] as String;
  String who(Json e) => e['userId'] as String;
  void receipt(Json e, {DateTime? read, DateTime? delivered}) {
    chats.inThread(chat(e), (t) => t.receipt(who(e), read: read, delivered: delivered));
    chats.inChats((c) => c.receipt(chat(e), who(e), read: read, delivered: delivered));
  }

  on('typing', (e) => ref.read(typingProvider.notifier).put(chat(e), who(e), e['typing'] as bool));
  on('presence', (e) => ref.read(presenceProvider.notifier).put(who(e), presenceOf(e)));
  on('message', (e) {
    final message = Message.fromJson(e['message'] as Json);
    final from = message.sender?.id;
    if (from != null) ref.read(typingProvider.notifier).put(chat(e), from, false);
    chats.addMessage(chat(e), message);
    if (from != ref.read(memberIdProvider)) socket.emit('delivered', {'conversationId': chat(e)});
  });
  on('message-updated', (e) => chats.messageEdited(chat(e), e['messageId'] as String, e['body'] as String, dateOf(e['editedAt'])));
  on('message-deleted', (e) => chats.messageDeleted(chat(e), e['messageId'] as String));
  on('reaction', (e) => chats.inThread(chat(e), (t) => t.reacted(e['messageId'] as String, who(e), e['emoji'] as String?)));
  on('delivered', (e) => receipt(e, delivered: dateOf(e['at'])));
  on('read', (e) {
    if (who(e) == ref.read(memberIdProvider)) chats.markChatRead(chat(e));
    receipt(e, read: dateOf(e['at']));
  });
});

/// What the connection hands over isn't typed the way JSON from the API is.
Object? _plain(Object? v) => switch (v) {
      Map() => <String, dynamic>{for (final e in v.entries) '${e.key}': _plain(e.value)},
      List() => [for (final x in v) _plain(x)],
      _ => v,
    };
