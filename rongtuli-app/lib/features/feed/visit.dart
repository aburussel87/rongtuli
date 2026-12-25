import 'dart:async';
import 'dart:math';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';

/// A visit to the feed. The server keeps one order per visit, so going into an artwork and back shows
/// the same feed; after a while, or a refresh, it is ranked again.
class Visit extends Notifier<Json> {
  static const _key = 'tulio.feedSeen';
  static const _long = Duration(minutes: 10);
  static const _maxSeen = 150;

  DateTime _began = DateTime.now();

  @override
  Json build() => _fresh();

  Json _fresh() {
    _began = DateTime.now();
    final load = List.generate(10, (_) => Random().nextInt(36).toRadixString(36)).join();
    return {'load': load, 'seen': _seen().join(',')};
  }

  /// `now`: the member pulled the feed down.
  void renew({bool now = false}) {
    if (now || DateTime.now().difference(_began) > _long) state = _fresh();
  }

  List<String> _seen() => ref.read(prefsProvider).getStringList(_key) ?? const [];

  /// Kept in step with SEEN_KEY_LENGTH and FeedQueryDto in the backend.
  void markSeen(String id) {
    final short = id.substring(0, 8);
    final seen = [..._seen().where((s) => s != short), short];
    ref.read(prefsProvider).setStringList(_key, seen.sublist(max(0, seen.length - _maxSeen)));
  }
}

final visitProvider = NotifierProvider<Visit, Json>(Visit.new);

/// Counts an artwork as seen once half of it, or half a screen of it, was in view for a second.
class Seen extends ConsumerStatefulWidget {
  const Seen({super.key, required this.id, required this.child});
  final String id;
  final Widget child;

  @override
  ConsumerState<Seen> createState() => _SeenState();
}

class _SeenState extends ConsumerState<Seen> {
  Timer? _timer;
  int _ticks = 0;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(milliseconds: 500), (_) => _look());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _look() {
    final box = context.findRenderObject();
    if (box is! RenderBox || !box.hasSize || !TickerMode.valuesOf(context).enabled) return;
    final top = box.localToGlobal(Offset.zero).dy;
    final screen = View.of(context).physicalSize.height / View.of(context).devicePixelRatio;
    final inView = min(screen, top + box.size.height) - max(0, top);
    _ticks = inView >= min(box.size.height, screen) / 2 ? _ticks + 1 : 0;
    if (_ticks < 2) return;
    _timer?.cancel();
    ref.read(visitProvider.notifier).markSeen(widget.id);
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
