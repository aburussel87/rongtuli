import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/live/live.dart';
import '../../../core/session.dart';
import 'models.dart';

/// Who is here now. Filled from what the API sends, then kept current by the live connection.
class PresenceStore extends Notifier<Map<String, Presence>> {
  @override
  Map<String, Presence> build() {
    ref.watch(memberIdProvider);
    return const {};
  }

  void put(String userId, Presence p) {
    if (state[userId] != p) state = {...state, userId: p};
  }

  void seed(Iterable<ThreadPerson> people) {
    final fresh = {for (final p in people) if (p.presence != null && state[p.id] != p.presence) p.id: p.presence!};
    if (fresh.isNotEmpty) state = {...state, ...fresh};
  }
}

final presenceProvider = NotifierProvider<PresenceStore, Map<String, Presence>>(PresenceStore.new);

const activeNow = 'Active now';

/// "Active now", "Active 5m ago", or "Inactive" when we don't know when they were last here.
String? presenceLabel(Presence? p) {
  if (p == null) return null;
  if (p.online) return activeNow;
  if (p.lastSeenAt == null) return 'Inactive';
  final mins = (DateTime.now().difference(p.lastSeenAt!).inSeconds / 60).round().clamp(1, 1 << 30);
  if (mins < 60) return 'Active ${mins}m ago';
  final hours = (mins / 60).round();
  return hours < 24 ? 'Active ${hours}h ago' : 'Active ${(hours / 24).round()}d ago';
}

/// Who is typing, by chat.
class TypingStore extends Notifier<Map<String, Set<String>>> {
  /// Hide it if no repeat arrives (lost signal, closed app).
  static const _show = Duration(seconds: 6);
  final _timers = <(String, String), Timer>{};

  @override
  Map<String, Set<String>> build() {
    // Starts empty again with every connection.
    ref.watch(liveProvider);
    ref.onDispose(() {
      for (final timer in _timers.values) {
        timer.cancel();
      }
      _timers.clear();
    });
    return const {};
  }

  void put(String chat, String userId, bool typing) {
    final key = (chat, userId);
    _timers.remove(key)?.cancel();
    if (typing) _timers[key] = Timer(_show, () => put(chat, userId, false));
    final now = state[chat] ?? const <String>{};
    if (now.contains(userId) != typing) state = {...state, chat: typing ? {...now, userId} : now.difference({userId})};
  }
}

final typingProvider = NotifierProvider<TypingStore, Map<String, Set<String>>>(TypingStore.new);
