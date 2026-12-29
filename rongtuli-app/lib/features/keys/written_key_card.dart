import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/save_file.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'words.dart';

/// The key of an original that was just locked, to write down.
Future<void> showArtworkKey(BuildContext context, String key, {required String title}) => showModal<void>(
      context,
      title: 'The key to your original',
      builder: (context) => Stacked(gap: 12, [
        Prose('This key opens the full-size file of “$title”. Tulio keeps only a fingerprint of it, so **we can’t send it again**. When you transfer the artwork, this key stops working and the new owner gets their own.', colour: context.c.ink2),
        WrittenKeyCard(key, file: artworkFile(title), done: 'Continue', onDone: () => Navigator.of(context).pop()),
      ]),
    );

/// A key to write down: shown in groups, to copy or keep as a file. `onDone` asks for a promise that it is saved.
class WrittenKeyCard extends ConsumerStatefulWidget {
  const WrittenKeyCard(this.value, {super.key, required this.file, required this.done, required this.onDone, this.busy = false});
  final String value, done;
  final KeyFile file;
  final VoidCallback onDone;
  final bool busy;

  @override
  ConsumerState<WrittenKeyCard> createState() => _WrittenKeyCardState();
}

class _WrittenKeyCardState extends ConsumerState<WrittenKeyCard> {
  bool _saved = false;

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: widget.value));
    ref.read(toastsProvider.notifier).good('Copied');
  }

  void _keep() => keepBytes(ref, utf8.encode('${widget.file.about}\n\n${widget.value}\n\nKeep this somewhere safe. Tulio can’t give it to you again, and nobody from Tulio will ask for it.\n'), widget.file.name);

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final [kind, ...groups] = widget.value.split('-');
    Color wash(int paint) => Color.alphaBlend(c.paints[paint].withValues(alpha: 0.13), c.surface2);
    return Stacked(gap: 12, [
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line), gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [wash(0), wash(3)])),
        child: Stacked(gap: 8, [
          Row(spacing: 8, children: [Ico(TIcons.keyIcon, size: 18, colour: c.primaryText), Text(kind, style: context.text(12, weight: 700, colour: c.primaryText))]),
          Semantics(
            label: widget.value,
            child: ExcludeSemantics(
              child: Column(spacing: 6, children: [
                for (var i = 0; i < groups.length; i += 3)
                  Row(children: [
                    for (final group in groups.sublist(i, i + 3))
                      Expanded(child: Text(group, textAlign: TextAlign.center, style: context.text(17, weight: 700).copyWith(letterSpacing: 1.6, fontFeatures: const [FontFeature.tabularFigures(), FontFeature.slashedZero()]))),
                  ]),
              ]),
            ),
          ),
        ]),
      ),
      Wrap(spacing: 8, runSpacing: 8, children: [
        Button('Copy', small: true, kind: Btn.soft, icon: const Ico(TIcons.copy, size: 16), onTap: _copy),
        Button('Save as a file', small: true, kind: Btn.soft, icon: const Ico(TIcons.download, size: 16), onTap: _keep),
      ]),
      CheckRow('I saved it somewhere safe', on: _saved, onTap: () => setState(() => _saved = !_saved)),
      Button(widget.done, wide: true, busy: widget.busy, onTap: _saved && !widget.busy ? widget.onDone : null),
    ]);
  }
}
