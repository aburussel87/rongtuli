import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/live/live.dart';
import 'data.dart';
import 'models.dart';

/// Keeps an open artwork's comments live: new ones appear, deleted ones go. The state is who is writing
/// one right now. Needs a signed-in member, like everything live.
class LiveComments extends Notifier<List<Author>> {
  LiveComments(this.artworkId);
  final String artworkId;

  /// Hide "typing" if no repeat arrives (lost signal, closed app).
  static const _show = Duration(seconds: 6);

  final _timers = <String, Timer>{};

  @override
  List<Author> build() {
    final socket = ref.watch(liveProvider);
    if (socket == null) return const [];

    void onTyping(dynamic e) {
      final j = Json.from(e as Map);
      if (j['artworkId'] != artworkId) return;
      final person = authorOf(Json.from(j['user'] as Map));
      if (j['typing'] != true) return _stopped(person.id);
      _timers[person.id]?.cancel();
      _timers[person.id] = Timer(_show, () => _stopped(person.id));
      if (!state.any((p) => p.id == person.id)) state = [...state, person];
    }

    void onComment(dynamic e) {
      final j = Json.from(e as Map);
      if (j['artworkId'] != artworkId) return;
      final raw = Json.from(j['comment'] as Map);
      final comment = Comment.fromJson({...raw, 'author': Json.from(raw['author'] as Map)});
      _stopped(comment.author.id);
      ref.read(commentsProvider(artworkId).notifier).edit((list) => list.items.any((c) => c.id == comment.id) ? list : list.copyWith(items: [comment, ...list.items], total: list.total + 1));
    }

    void onRemoved(dynamic e) {
      final j = e as Map;
      if (j['artworkId'] != artworkId) return;
      ref.read(commentsProvider(artworkId).notifier).edit((list) {
        final left = [...list.items.where((c) => c.id != j['id'])];
        return left.length == list.items.length ? list : list.copyWith(items: left, total: list.total - 1);
      });
    }

    socket
      ..on('comment-typing', onTyping)
      ..on('comment', onComment)
      ..on('comment-removed', onRemoved)
      // Once let in, fetch what was posted between loading the page (or losing the connection) and now.
      ..emitWithAck('watch-artwork', artworkId, ack: (dynamic ok) {
        if (ok == true && ref.mounted) ref.invalidate(commentsProvider(artworkId));
      });
    ref.onDispose(() {
      socket
        ..off('comment-typing', onTyping)
        ..off('comment', onComment)
        ..off('comment-removed', onRemoved);
      if (socket.connected) socket.emit('watch-artwork', null);
      for (final timer in _timers.values) {
        timer.cancel();
      }
      _timers.clear();
    });
    return const [];
  }

  void _stopped(String id) {
    _timers.remove(id)?.cancel();
    if (state.any((p) => p.id == id)) state = [...state.where((p) => p.id != id)];
  }
}

final liveCommentsProvider = NotifierProvider.autoDispose.family<LiveComments, List<Author>, String>(LiveComments.new);
