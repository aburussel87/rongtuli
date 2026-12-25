import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/theme.dart';
import '../../../widgets/ui/ui.dart';
import '../data/thread.dart';

/// Asks before deleting my message for everyone. Closes with true once it's gone.
class Unsend extends ConsumerStatefulWidget {
  const Unsend(this.chat, this.messageId, {super.key});
  final String chat, messageId;

  @override
  ConsumerState<Unsend> createState() => _UnsendState();
}

class _UnsendState extends ConsumerState<Unsend> {
  bool _busy = false;
  Object? _error;

  Future<void> _unsend() async {
    setState(() => _busy = true);
    try {
      await ref.read(threadProvider(widget.chat).notifier).unsend(widget.messageId);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 12, children: [
        Text('It will be removed for everyone in this chat, with its photos and files. They may have seen it already.', style: context.text(14, colour: context.c.muted)),
        ErrorBox(_error),
        ModalActions([
          Button('Cancel', kind: Btn.ghost, onTap: () => Navigator.of(context).pop()),
          Button('Unsend', kind: Btn.danger, busy: _busy, onTap: _unsend),
        ]),
      ]);
}
