import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'original_access.dart';

/// Runs `work` with the keys of this device. When the original is older than those, asks for its own key once and
/// runs it with that. Null: they closed the dialog.
Future<T?> withArtworkKey<T>(BuildContext context, String action, Future<T> Function(String? typed) work) async {
  try {
    return await work(null);
  } on NeedsArtworkKey {
    if (!context.mounted) return null;
  }
  return showModal<T>(context, title: 'Enter the artwork key', builder: (_) => _AskKey<T>(action, work));
}

class _AskKey<T> extends ConsumerStatefulWidget {
  const _AskKey(this.action, this.work);
  final String action;
  final Future<T> Function(String? typed) work;

  @override
  ConsumerState<_AskKey<T>> createState() => _AskKeyState<T>();
}

class _AskKeyState<T> extends ConsumerState<_AskKey<T>> with Acting {
  late final _text = input();

  Future<void> _go() async {
    late T result;
    final done = await act(() async => result = await widget.work(_text.text));
    if (done && mounted) Navigator.of(context).pop(result);
  }

  @override
  Widget build(BuildContext context) => Stacked(gap: 16, [
        Text('You have new account keys, so this original needs its own key once. After that this device opens it by itself.', style: context.text(14, colour: context.c.ink2)),
        Field(label: 'Artwork key', child: TextBox(controller: _text, hint: 'TA-XXXX-XXXX-…', lines: 2, maxLines: 3, capitals: TextCapitalization.characters)),
        Button(widget.action, wide: true, busy: busy, onTap: _go),
      ]);
}
