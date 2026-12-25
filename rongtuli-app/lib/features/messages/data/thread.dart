import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api.dart';
import '../../../core/counts.dart';
import '../../../core/data/json.dart';
import '../../../core/live/live.dart';
import '../../../core/live/topics.dart';
import '../../../core/providers.dart';
import '../../../core/session.dart';
import 'conversations.dart';
import 'freshness.dart';
import 'library.dart';
import 'models.dart';
import 'outbox.dart';
import 'presence.dart';

/// The app is in front.
bool get appVisible => switch (WidgetsBinding.instance.lifecycleState) {
  null || AppLifecycleState.resumed || AppLifecycleState.inactive => true,
  _ => false,
};

/// This chat is on screen, so its messages are read as they arrive.
bool chatOnScreen(Ref ref, String id) => appVisible && _shows(ref.read(herePathProvider), id, ref.read(chatPlacesProvider)[id]);

bool _shows(String here, String id, String? place) => here == '/messages/$id' || here == place;

/// Other pages that have a chat in them, such as a commission's, by chat.
final chatPlacesProvider = Provider((ref) => <String, String>{});

/// An open chat. Everything in it is live: messages, edits, reactions and ticks change it in place.
class ThreadNotifier extends AsyncNotifier<Thread> {
  ThreadNotifier(this.id);
  final String id;

  @override
  Future<Thread> build() async {
    // Not by building again, which would drop what only this device has.
    ref.listen(topicProvider('messages'), (_, _) => refresh());
    final thread = Thread.fromJson(await ref.fetch<Json>(_address));
    if (!ref.mounted) return thread;
    ref.read(presenceProvider.notifier).seed(thread.participants);
    if (_missed) Future.microtask(refresh);
    return thread;
  }

  /// Loading doesn't count as reading: the open page says so itself, once the chat is on screen.
  String get _address => '/conversations/$id?markRead=false';

  /// Something arrived while the chat was still loading, and may not be in it.
  bool _missed = false;
  final _fresh = Freshness();

  void _changed() {
    _fresh.changed();
    if (!state.hasValue) _missed = true;
  }

  /// Loads the latest messages again, keeping what is already shown: older ones that were scrolled to, and
  /// mine that are still being sent.
  Future<void> refresh() async {
    if (!state.hasValue) return ref.invalidateSelf();
    final Thread? latest;
    try {
      latest = await _fresh.load(() async => Thread.fromJson(await ref.read(apiProvider).get<Json>(_address)));
    } catch (_) {
      // What is shown stays; the next change or connection tries again.
      return;
    }
    if (!ref.mounted || latest == null) return;
    ref.read(presenceProvider.notifier).seed(latest.participants);
    edit((shown) => mergeThread(shown, latest!));
  }

  void edit(Thread Function(Thread) change) {
    if (state.value case final now?) state = AsyncData(change(now));
  }

  void _each(Message Function(Message) change) => edit((t) => t.copyWith(messages: [...t.messages.map(change)]));

  /// Adds a message, or replaces mine that was being sent.
  void put(Message message) {
    _changed();
    edit((t) {
      final i = t.messages.indexWhere((m) => m.same(message));
      if (i < 0) return t.copyWith(messages: [...t.messages, message]);
      // It came twice (live, and as the answer to sending it). What is shown may have reactions since.
      if (t.messages[i].stored) return t;
      // My photos stay on screen from this device once sent, instead of loading again.
      final old = t.messages[i].attachments;
      final files = [for (final (n, a) in message.attachments.indexed) a.isPhoto && a.local == null && n < old.length ? a.withLocal(old[n].local) : a];
      return t.copyWith(messages: [...t.messages]..[i] = message.copyWith(attachments: files));
    });
  }

  void drop(String messageId) => edit((t) => t.copyWith(messages: [...t.messages.where((m) => m.id != messageId)]));

  void progress(String clientId, double part) => _each((m) => m.clientId == clientId && m.sending == Sending.pending ? m.copyWith(progress: part) : m);

  /// Also in the replies that quote it.
  void edited(String messageId, String body, DateTime? editedAt) {
    _changed();
    final quote = body.length > 140 ? '${body.substring(0, 139)}…' : body;
    _each((m) {
      if (m.id == messageId) return m.copyWith(body: body, editedAt: () => editedAt);
      final q = m.replyTo;
      return quote.isNotEmpty && q?.id == messageId ? m.copyWith(replyTo: (id: q!.id, senderId: q.senderId, senderName: q.senderName, preview: quote)) : m;
    });
  }

  void deleted(String messageId) {
    _changed();
    _each((m) {
      if (m.id == messageId) return m.copyWith(deleted: true, body: '', attachments: const [], reactions: const []);
      final q = m.replyTo;
      return q?.id == messageId ? m.copyWith(replyTo: (id: q!.id, senderId: q.senderId, senderName: q.senderName, preview: unsent)) : m;
    });
  }

  /// Null takes a reaction back.
  void reacted(String messageId, String userId, String? emoji) {
    _changed();
    _each((m) => m.id == messageId ? m.copyWith(reactions: [...m.reactions.where((r) => r.userId != userId), if (emoji != null) (userId: userId, emoji: emoji)]) : m);
  }

  void receipt(String userId, {DateTime? read, DateTime? delivered}) => edit(
    (t) => t.copyWith(
      participants: [for (final p in t.participants) p.id == userId ? p.moved(read: read, delivered: delivered) : p],
    ),
  );

  Future<void>? _older;

  /// Loads the page before the first message shown. Safe to call while it is already loading.
  Future<void> loadOlder() => _older ??= _loadOlder().whenComplete(() => _older = null);

  Future<void> _loadOlder() async {
    final first = state.value?.messages.firstOrNull;
    if (first == null || !state.value!.hasMore) return;
    final page = Thread.fromJson(await ref.read(apiProvider).get<Json>('/conversations/$id${qs({'before': first.createdAt.toUtc().toIso8601String()})}'));
    if (!ref.mounted) return;
    edit((t) {
      final have = {for (final m in t.messages) m.id};
      return t.copyWith(messages: [...page.messages.where((m) => !have.contains(m.id)), ...t.messages], hasMore: page.hasMore);
    });
  }

  // ───────────── What I do ─────────────

  /// Shows my message at once and sends it. If that fails it stays, marked "Not sent", and can be sent
  /// again: the server stores one message per client id, however often it is sent.
  Future<void> send(Message m) async {
    put(m.copyWith(sending: Sending.pending, progress: 0));
    try {
      final saved = await ref.read(outboxProvider).send(id, m, (part) => ref.mounted ? progress(m.clientId!, part) : null);
      if (ref.mounted) ref.read(chatChangesProvider).addMessage(id, saved);
    } catch (_) {
      if (!ref.mounted) return;
      // The answer got lost, but the message had arrived: the live connection already brought it.
      if (state.value?.messages.any((x) => x.clientId == m.clientId && x.stored) ?? false) return;
      put(m.copyWith(sending: Sending.failed));
      rethrow;
    }
  }

  Future<void> react(String messageId, String? emoji) async {
    final me = ref.read(memberIdProvider);
    if (me == null) return;
    reacted(messageId, me, emoji);
    final path = '/conversations/$id/messages/$messageId/reaction';
    try {
      final api = ref.read(apiProvider);
      await (emoji == null ? api.delete<Object?>(path) : api.send<Object?>('PUT', path, {'emoji': emoji}));
    } catch (_) {
      if (ref.mounted) await refresh();
      rethrow;
    }
  }

  Future<void> saveEdit(Message m, String body) async {
    ref.read(chatChangesProvider).messageEdited(id, m.id, body, DateTime.now());
    try {
      final saved = Message.fromJson(await ref.read(apiProvider).patch<Json>('/conversations/$id/messages/${m.id}', {'body': body}));
      if (ref.mounted) ref.read(chatChangesProvider).messageEdited(id, m.id, saved.body, saved.editedAt);
    } catch (_) {
      if (ref.mounted) ref.read(chatChangesProvider).messageEdited(id, m.id, m.body, m.editedAt);
      rethrow;
    }
  }

  Future<void> unsend(String messageId) async {
    await ref.read(apiProvider).delete<Object?>('/conversations/$id/messages/$messageId');
    if (ref.mounted) ref.read(chatChangesProvider).messageDeleted(id, messageId);
  }

  Future<void> markRead() async {
    await ref.read(apiProvider).post<Object?>('/conversations/$id/read');
    if (ref.mounted) ref.read(chatChangesProvider).markChatRead(id);
  }
}

final threadProvider = AsyncNotifierProvider.autoDispose.family<ThreadNotifier, Thread, String>(ThreadNotifier.new);

/// The latest messages from the server, joined to what the chat shows.
Thread mergeThread(Thread shown, Thread latest) {
  final newest = latest.messages.lastOrNull?.createdAt;
  bool missing(Message m) => !latest.messages.any((x) => x.same(m) || m.same(x));
  // Arrived live while this was loading, or mine and not stored yet.
  final extra = shown.messages.where((m) => missing(m) && (!m.stored || newest == null || m.createdAt.isAfter(newest)));
  final joins = shown.messages.indexWhere((m) => m.id == latest.messages.firstOrNull?.id);
  // Not joined up: so much arrived meanwhile that there would be a gap. Then start from the latest again.
  final older = joins > 0 ? shown.messages.sublist(0, joins) : const <Message>[];
  final mine = {
    for (final m in shown.messages)
      for (final a in m.attachments)
        if (a.local != null) a.id: a.local,
  };
  return latest.copyWith(
    participants: keepReceipts(latest.participants, shown.participants),
    messages: [
      ...older,
      for (final m in latest.messages) m.attachments.any((a) => mine.containsKey(a.id)) ? m.copyWith(attachments: [for (final a in m.attachments) a.withLocal(mine[a.id])]) : m,
      ...extra,
    ],
    hasMore: older.isEmpty ? latest.hasMore : shown.hasMore,
  );
}

/// A tick that came live while this was loading isn't undone.
List<ThreadPerson> keepReceipts(List<ThreadPerson> fetched, List<ThreadPerson>? shown) => [
  for (final p in fetched)
    if (shown?.where((s) => s.id == p.id).firstOrNull case final s?) p.moved(read: s.lastReadAt, delivered: s.lastDeliveredAt) else p,
];

/// Changes that show in more than one place: the open chat, the list of chats, and the badge.
class ChatChanges {
  ChatChanges(this._ref);
  final Ref _ref;

  void inThread(String id, void Function(ThreadNotifier) change) {
    if (_ref.read(threadProvider(id).exists)) change(_ref.read(threadProvider(id).notifier));
  }

  void inChats(void Function(ConversationsNotifier) change) {
    if (_ref.read(conversationsProvider.exists)) change(_ref.read(conversationsProvider.notifier));
  }

  /// A new message, from someone or mine. Safe to call twice for the same one.
  void addMessage(String id, Message m) {
    inThread(id, (t) => t.put(m));
    if (m.attachments.isNotEmpty || m.body.contains(RegExp('https?://', caseSensitive: false))) _ref.invalidate(libraryProvider);
    final seen = m.sender?.id == _ref.read(memberIdProvider) || chatOnScreen(_ref, id);
    inChats((c) => c.put(id, m, seen: seen));
    if (!seen) _ref.invalidate(countsProvider);
  }

  void messageEdited(String id, String messageId, String body, DateTime? editedAt) {
    inThread(id, (t) => t.edited(messageId, body, editedAt));
    if (body.isNotEmpty) inChats((c) => c.edited(id, messageId, body));
  }

  void messageDeleted(String id, String messageId) {
    inThread(id, (t) => t.deleted(messageId));
    inChats((c) => c.refresh());
    _ref.invalidate(libraryProvider);
  }

  /// I read it, here or on another device.
  void markChatRead(String id) {
    inChats((c) => c.markRead(id));
    _ref.invalidate(countsProvider);
  }
}

/// Its own provider: a chat can't look itself up.
final chatChangesProvider = Provider(ChatChanges.new);
