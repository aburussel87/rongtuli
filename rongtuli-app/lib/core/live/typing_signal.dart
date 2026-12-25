import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'live.dart';

/// Tells others "… is typing" while someone writes, sparingly: the server allows a few events a second.
class TypingSignal {
  TypingSignal(this._ref, this._target);
  final WidgetRef _ref;

  /// Where: {'artworkId': …} or {'conversationId': …}.
  final Map<String, String> _target;

  static const _repeat = Duration(milliseconds: 2500), _idle = Duration(seconds: 4);

  DateTime? _sent;
  Timer? _timer;

  void note(String text) {
    if (text.trim().isEmpty) return stop();
    final now = DateTime.now();
    if (_sent == null || now.difference(_sent!) > _repeat) {
      _sent = now;
      _send(true);
    }
    _timer?.cancel();
    _timer = Timer(_idle, stop);
  }

  void stop() {
    _timer?.cancel();
    if (_sent == null) return;
    _sent = null;
    _send(false);
  }

  /// When its page closes, where `ref` can't be used any more.
  void dispose() => _timer?.cancel();

  void _send(bool typing) => _ref.read(liveProvider)?.emit('typing', {..._target, 'typing': typing});
}
