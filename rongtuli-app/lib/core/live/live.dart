import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import '../api/api_error.dart';
import '../config.dart';
import '../data/json.dart';
import '../pricing.dart';
import '../providers.dart';
import '../session.dart';
import '../toasts.dart';
import 'topics.dart';

/// Keeps open screens fresh, as lib/live.tsx does on the website: the server says what changed, and
/// whatever shows it loads again. The state is the connected socket, or null.
class Live extends Notifier<io.Socket?> {
  /// A connection attempt that hasn't worked after this long is started again.
  static const _attemptTime = Duration(seconds: 15);

  /// The server checks who it is just after connecting. Staying connected this long means it let us in.
  static const _settledTime = Duration(seconds: 5);

  io.Socket? _socket;
  Timer? _next, _settled, _flush, _spread;
  final _pending = <String>{};
  int _retry = 0;

  @override
  io.Socket? build() {
    final member = ref.watch(memberIdProvider);
    if (member == null) return null;
    _retry = 0;
    final socket = _socket = io.io(
      Config.apiUrl,
      io.OptionBuilder()
          .setTransports(['websocket'])
          .enableForceNew()
          .disableAutoConnect()
          .disableReconnection()
          .setAuthFn(_giveTicket)
          // The server only lets Tulio's own pages in. A browser says this by itself.
          .setExtraHeaders(kIsWeb ? const {} : const {'origin': Config.siteUrl})
          .build(),
    );
    _listen(socket);
    ref.onDispose(() {
      _socket = null;
      for (final timer in [_next, _settled, _flush, _spread]) {
        timer?.cancel();
      }
      _flush = null;
      socket
        ..clearListeners()
        ..dispose();
    });
    Future.microtask(_attempt);
    return null;
  }

  /// Each connection asks for a fresh ticket that works for a minute; the session itself never goes there.
  void _giveTicket(Function(Map<dynamic, dynamic>) give) async {
    try {
      give({'ticket': (await ref.read(apiProvider).post<Json>('/auth/ws-ticket'))['ticket']});
    } on ApiError catch (e) {
      // Signed out from another device: ask again who is signed in.
      if (e.status == 401 && ref.mounted) ref.invalidate(sessionProvider);
      give({});
    }
  }

  void _attempt() {
    _next?.cancel();
    final socket = _socket;
    if (socket == null || socket.connected) return;
    socket
      ..disconnect()
      ..connect();
    _next = Timer(_attemptTime, _reconnect);
  }

  void _reconnect() {
    _next?.cancel();
    if (_socket == null) return;
    final wait = math.min(30000, 1000 * math.pow(2, math.min(_retry++, 6)).toInt());
    _next = Timer(Duration(milliseconds: wait + math.Random().nextInt(500)), _attempt);
  }

  /// The app is in front again, or the internet is back.
  void wake() {
    _retry = 0;
    _attempt();
  }

  void _listen(io.Socket socket) {
    socket
      ..onConnect((_) {
        _next?.cancel();
        _settled = Timer(_settledTime, () => _retry = 0);
        // Everything sent while this device was away has reached it now.
        socket.emit('delivered', <String, Object?>{});
        state = socket;
        // Events may have been missed while disconnected.
        ref.read(livePricesProvider.notifier).set(null);
        _changed([...topics, 'prices']);
      })
      ..onDisconnect((_) {
        _settled?.cancel();
        state = null;
        _reconnect();
      })
      ..onConnectError((_) {
        state = null;
        _reconnect();
      })
      ..on('changed', (e) => _changed([(e as Map)['topic'] as String]))
      ..on('prices', _prices)
      ..on('notice', (e) => _notice(Map<String, dynamic>.from(e as Map)));
  }

  /// The new prices come with the event. What the server works out from them is asked for a little later, at
  /// a different moment on every device, so they don't all ask at once.
  void _prices(Object? prices) {
    if (prices is Map) ref.read(livePricesProvider.notifier).set(Map<String, dynamic>.from(prices));
    _spread?.cancel();
    _spread = Timer(Duration(milliseconds: math.Random().nextInt(3000)), () => _changed(['prices']));
  }

  /// Bursts count as one: each topic loads again at most twice a second.
  void _changed(Iterable<String> names) {
    _pending.addAll(names);
    _flush ??= Timer(const Duration(milliseconds: 500), () {
      _flush = null;
      for (final name in _pending) {
        ref.read(topicProvider(name).notifier).changed();
      }
      _pending.clear();
    });
  }

  void _notice(Json n) {
    final toasts = ref.read(toastsProvider.notifier);
    final link = n['link'] as String?;
    if (n['topic'] == 'messages') {
      // Already looking at this chat: it updates in place, so no pop-up.
      final here = ref.read(herePathProvider);
      if (here.startsWith('/messages') || here == link) return;
      if (n['from'] case final Map from) {
        toasts.show((n['preview'] ?? n['text']) as String,
            link: link, from: (username: from['username'] as String, displayName: from['displayName'] as String, avatarUrl: from['avatarUrl'] as String?));
        return;
      }
    }
    toasts.show(n['text'] as String, link: link);
  }
}

final liveProvider = NotifierProvider<Live, io.Socket?>(Live.new);

/// The page that is open, for deciding whether a pop-up is needed.
class HerePath extends Notifier<String> {
  @override
  String build() => '/';
  void set(String path) => state = path;
}

final herePathProvider = NotifierProvider<HerePath, String>(HerePath.new);
