import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/files.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/paint_steps.dart';
import '../../widgets/ui/ui.dart';
import '../keys/key_gate.dart';
import '../keys/send_original.dart';
import '../keys/words.dart';
import '../keys/written_key_card.dart';
import '../upload/draft.dart';
import '../upload/sent_copy.dart';
import 'data.dart';
import 'work_picture.dart';

const _steps = <PaintStep>[
  (TIcons.lock, 'Your file is locked on your device', 'We store it locked. Nobody can open it without the key, not even Tulio.'),
  (TIcons.eye, 'The buyer sees a small copy', 'At most ${ArtworkDraft.lockedSize} px, with a watermark all over it.'),
  (TIcons.keyIcon, 'You get its key', 'We show it once. Write it down.'),
  (TIcons.reply, 'Then you transfer the ownership', 'The buyer already paid. When they accept and confirm, you get your money.'),
];

/// The artist hands in digital work: the original stays locked, the buyer gets a small copy (`send`) to look at.
Future<void> handIn(BuildContext context, CommissionDetail c, {required Future<void> Function(PickedFile copy) send}) async {
  final key = await showModal<String>(context, title: 'Hand in the finished piece', wide: true, builder: (_) => _HandIn(c, send: send));
  if (key == null || !context.mounted) return;
  await showModal<void>(
    context,
    title: 'The key to your original',
    builder: (context) => Stacked(gap: 12, [
      Prose('Tulio keeps only a fingerprint of it, so **we can’t send it again**. It stops working when you transfer the ownership to the buyer.', colour: context.c.ink2),
      WrittenKeyCard(key, file: artworkFile(c.title), done: 'Continue', onDone: () => Navigator.of(context).pop()),
    ]),
  );
}

class _HandIn extends ConsumerStatefulWidget {
  const _HandIn(this.c, {required this.send});
  final CommissionDetail c;
  final Future<void> Function(PickedFile copy) send;

  @override
  ConsumerState<_HandIn> createState() => _HandInState();
}

class _HandInState extends ConsumerState<_HandIn> with Acting {
  PickedFile? _file;
  String _step = '';

  /// Of the original that is stored now. When only the small copy failed, it isn't sent again.
  ({String key, PickedFile file})? _stored;

  Future<void> _send() async {
    final file = _file;
    if (file == null) return ref.read(toastsProvider.notifier).bad('Choose the full-size original');
    final keys = await requireKeys(context, ref);
    if (keys == null || !mounted) return;
    void say(String step) {
      if (mounted) setState(() => _step = step);
    }

    final api = ref.read(apiProvider);
    final done = await act(() async {
      if (_stored?.file.bytes != file.bytes) _stored = (key: await sendOriginal(api, widget.c.id, keys, file, say), file: file);
      say('Sending the small copy…');
      await widget.send((await copyToSend(file, asIs: false, side: ArtworkDraft.lockedSize)).file);
    });
    if (done && mounted) Navigator.of(context).pop(_stored!.key);
  }

  @override
  Widget build(BuildContext context) {
    final form = Stacked([
      WorkPicture('The full-size original', file: _file, onPick: busy ? null : (f) => setState(() => _file = f)),
      Prose('The buyer gets exactly this file, so don’t choose a compressed copy. [Learn more](/learn/ownership)', size: 12, colour: context.c.muted),
      Button(busy ? _step : 'Lock it and hand it in', wide: true, busy: busy, onTap: _send),
    ]);
    // Its key is shown at the end: the dialog stays until then.
    return PopScope(
      canPop: !busy,
      child: context.isWide
          ? Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 20, children: [const Expanded(child: PaintSteps(_steps)), Expanded(child: form)])
          : Stacked(gap: 20, [const PaintSteps(_steps), form]),
    );
  }
}
