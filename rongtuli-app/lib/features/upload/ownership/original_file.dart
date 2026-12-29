import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/files.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/files/pick_files.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../draft.dart';

/// The full-size file of digital work. Asked for on purpose, never taken from the pictures.
class OriginalFile extends ConsumerStatefulWidget {
  const OriginalFile(this.d, {super.key, required this.onExplain});
  final ArtworkDraft d;
  final VoidCallback onExplain;

  @override
  ConsumerState<OriginalFile> createState() => _OriginalFileState();
}

class _OriginalFileState extends ConsumerState<OriginalFile> {
  (int, int)? _pixels;

  Future<void> _use(PickedFile file) async {
    // Kinds the server can't read (iPhones have their own) would be no use to the next owner either.
    final own = pictureKind(file.bytes) == null ? await shrink(file, 1 << 14) : file;
    if (!mounted) return;
    widget.d.set(() => widget.d.artworkFile = own);
    final pixels = await pixelsOf(own.bytes).then<(int, int)?>((p) => p, onError: (_) => null);
    if (mounted && identical(widget.d.artworkFile?.bytes, own.bytes)) setState(() => _pixels = pixels);
  }

  Future<void> _pick() async {
    final file = (await pickPictures(ref)).firstOrNull;
    if (file != null && mounted) await _use(file);
  }

  @override
  Widget build(BuildContext context) {
    final (c, d, px) = (context.c, widget.d, _pixels);
    final file = d.artworkFile;
    final has = file != null || d.hasOriginal;
    return TulioCard(
      padding: const EdgeInsets.all(16),
      child: Stacked(gap: 8, [
        Row(spacing: 8, children: [Ico(TIcons.lock, size: 18, colour: c.primaryText), Expanded(child: Text('Your original, locked', style: context.text(14, weight: 700)))]),
        Text('The full-size file. It is locked on your device before we store it, and only its owner’s key opens it. JPG, PNG or WebP up to $maxPictureMb MB.', style: context.text(12, colour: c.muted)),
        Align(alignment: Alignment.centerLeft, child: TextLink('How it works', onTap: widget.onExplain)),
        if (file != null)
          Text('${file.name} · ${px == null ? '' : '${px.$1} × ${px.$2} px · '}${fileSize(file.bytes.length)}', style: context.text(14, weight: 600))
        else
          Text(has ? 'Stored and locked.' : 'Not added yet: needed before you can publish.', style: context.text(14, colour: has ? c.goodText : c.warnText)),
        if (file != null && px != null && px.$1 <= ArtworkDraft.lockedSize && px.$2 <= ArtworkDraft.lockedSize)
          Text('This file is small. The new owner gets exactly this file, so check that it isn’t a compressed copy.', style: context.text(12, colour: c.warnText)),
        if (file != null && d.hasOriginal) Text('It takes the place of the stored original and gets a new key. The old key stops working.', style: context.text(12, colour: c.warnText)),
        Wrap(spacing: 8, runSpacing: 8, children: [
          Button(has ? 'Replace file' : 'Add the original file', small: true, kind: Btn.soft, onTap: _pick),
          if (!has && d.files.isNotEmpty && !d.look.asIs) Button('Use my first picture', small: true, kind: Btn.ghost, onTap: () => _use(d.files.first)),
        ]),
      ]),
    );
  }
}
