import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'live/topics.dart';
import 'toasts.dart';

/// What every form and button that sends something needs: its text boxes, whether it is busy, and a
/// pop-up when it didn't work.
mixin Acting<W extends ConsumerStatefulWidget> on ConsumerState<W> {
  final _inputs = <TextEditingController>[];
  String? _doing;

  bool get busy => _doing != null;

  /// Whether this one of several buttons is the busy one.
  bool doing(String what) => _doing == what;

  /// A text box's text, cleaned up with the form.
  TextEditingController input([String text = '']) {
    final made = TextEditingController(text: text);
    _inputs.add(made);
    return made;
  }

  /// Runs `work` once at a time. An error pops up; so does `done` when it worked. True: it worked.
  Future<bool> act(Future<void> Function() work, {String what = '', String? done, List<String> changes = const []}) async {
    if (busy) return false;
    final toasts = ref.read(toastsProvider.notifier);
    final topics = [for (final name in changes) ref.read(topicProvider(name).notifier)];
    setState(() => _doing = what);
    try {
      await work();
      for (final topic in topics) {
        topic.changed();
      }
      if (done != null) toasts.good(done);
      return true;
    } catch (e) {
      toasts.bad(e);
      return false;
    } finally {
      if (mounted) setState(() => _doing = null);
    }
  }

  /// Pops up the first thing that is wrong with a form. True: something is.
  bool wrong(List<String?> problems) {
    final first = problems.nonNulls.firstOrNull;
    if (first != null) ref.read(toastsProvider.notifier).bad(first);
    return first != null;
  }

  @override
  void dispose() {
    for (final made in _inputs) {
      made.dispose();
    }
    super.dispose();
  }
}

/// "Fill in …" when a text box is empty, "Write at least …" when it is too short.
String? need(String label, String text, {int min = 1}) {
  final length = text.trim().length;
  if (length == 0) return 'Fill in “$label”';
  return length < min ? '“$label” needs at least $min characters' : null;
}
