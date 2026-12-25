import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/files.dart';
import '../../core/theme/theme.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/picture_look.dart';
import 'draft.dart';

/// The actual artwork that buyers of the digital download get. Asked for on purpose, never taken from the pictures.
class ArtworkFile extends ConsumerStatefulWidget {
  const ArtworkFile(this.d, {super.key});
  final ArtworkDraft d;

  @override
  ConsumerState<ArtworkFile> createState() => _ArtworkFileState();
}

class _ArtworkFileState extends ConsumerState<ArtworkFile> {
  (int, int)? _pixels;

  Future<void> _use(PickedFile file) async {
    widget.d.set(() => widget.d.artworkFile = file);
    final pixels = await pixelsOf(file.bytes).then<(int, int)?>((p) => p, onError: (_) => null);
    if (mounted && identical(widget.d.artworkFile?.bytes, file.bytes)) setState(() => _pixels = pixels);
  }

  Future<void> _pick() async {
    final file = (await pickPictures(ref)).firstOrNull;
    if (file != null && mounted) await _use(file);
  }

  @override
  Widget build(BuildContext context) {
    final (c, d, px) = (context.c, widget.d, _pixels);
    final file = d.artworkFile;
    final has = file != null || d.hasDownloadFile;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16)),
      child: Stacked(gap: 8, [
        Stacked(gap: 0, [
          Text('The actual artwork', style: context.text(14, weight: 700)),
          Text('The full-size file buyers get after paying. Visitors never see it. JPG, PNG or WebP up to $maxPictureMb MB.', style: context.text(12, colour: c.muted)),
        ]),
        if (file != null)
          Text('${file.name} · ${px == null ? '' : '${px.$1} × ${px.$2} px · '}${fileSize(file.bytes.length)}', style: context.text(14, weight: 600))
        else
          Text(has ? 'Added. Buyers get this file.' : 'Not added yet: needed before you can publish.', style: context.text(14, colour: has ? c.goodText : c.warnText)),
        if (file != null && px != null && px.$1 <= PictureLook.maxSize && px.$2 <= PictureLook.maxSize)
          Text('This file is small. Buyers expect the full-size artwork, so check that it isn’t a compressed copy.', style: context.text(12, colour: c.warnText)),
        Wrap(spacing: 8, runSpacing: 8, children: [
          Button(has ? 'Replace file' : 'Add the artwork file', small: true, kind: Btn.soft, onTap: _pick),
          if (!has && d.files.isNotEmpty && !d.look.asIs) Button('Use my first picture’s original', small: true, kind: Btn.ghost, onTap: () => _use(d.files.first)),
        ]),
      ]),
    );
  }
}
