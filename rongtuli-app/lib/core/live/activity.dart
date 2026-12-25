import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import 'live.dart';

/// Tells the server whether the app is really in use (in front, and used in the last few minutes), so
/// "Active now" is honest.
class ActivityReporter extends ConsumerStatefulWidget {
  const ActivityReporter({super.key, required this.child});
  final Widget child;

  @override
  ConsumerState<ActivityReporter> createState() => _ActivityReporterState();
}

class _ActivityReporterState extends ConsumerState<ActivityReporter> {
  static const _idleAfter = Duration(minutes: 5);

  late final AppLifecycleListener _life;
  late final Timer _timer;
  DateTime _used = DateTime.now();
  bool _front = true;

  /// What the server believes. It takes a new connection to be active.
  bool _reported = true;

  @override
  void initState() {
    super.initState();
    _life = AppLifecycleListener(
      onShow: () {
        _front = true;
        ref.read(liveProvider.notifier).wake();
        _use();
      },
      onHide: () {
        _front = false;
        _report();
      },
    );
    // Notices going idle: no event says that nothing happened.
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _report());
    GestureBinding.instance.pointerRouter.addGlobalRoute(_onPointer);
    HardwareKeyboard.instance.addHandler(_onKey);
  }

  @override
  void dispose() {
    GestureBinding.instance.pointerRouter.removeGlobalRoute(_onPointer);
    HardwareKeyboard.instance.removeHandler(_onKey);
    _timer.cancel();
    _life.dispose();
    super.dispose();
  }

  void _onPointer(PointerEvent _) => _use();
  bool _onKey(KeyEvent _) {
    _use();
    return false;
  }

  void _use() {
    _used = DateTime.now();
    if (!_reported) _report();
  }

  void _report() {
    final socket = ref.read(liveProvider);
    if (socket == null) return;
    final active = _front && DateTime.now().difference(_used) < _idleAfter;
    if (active == _reported) return;
    _reported = active;
    // Away since the last input if it went idle, or since just now if the app was put away.
    socket.emit('presence', active ? {'active': true} : {'active': false, 'since': (_front ? _used : DateTime.now()).millisecondsSinceEpoch});
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<io.Socket?>(liveProvider, (_, socket) {
      if (socket == null) return;
      _reported = true;
      _report();
    });
    return widget.child;
  }
}
