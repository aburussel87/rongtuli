import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import 'draft.dart';
import 'original_note.dart';

/// The pictures, and what happens to them. `onRemove`: takes one off Tulio.
class ImagePanel extends ConsumerWidget {
  const ImagePanel(this.d, {super.key, required this.onRemove});
  final ArtworkDraft d;
  final ValueChanged<String> onRemove;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    Future<void> add() async {
      if (d.room < 1) return;
      final picked = await pickPictures(ref, most: d.room);
      if (picked.isNotEmpty) d.set(() => d.files = [...d.files, ...picked].take(ArtworkDraft.mostPictures - d.images.length).toList());
    }

    final empty = d.images.isEmpty && d.files.isEmpty;
    final cover = d.images.firstOrNull;
    return Stacked([
      ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 560),
        child: AspectRatio(
          aspectRatio: 4 / 5,
          child: Tap(
            label: empty ? 'Choose pictures' : 'Add more pictures',
            radius: 28,
            onTap: d.room < 1 ? null : add,
            child: Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(28)),
              child: ExcludeSemantics(
                child: Column(mainAxisAlignment: MainAxisAlignment.center, spacing: 16, children: [
                  if (empty)
                    Column(children: [
                      Ico(TIcons.upload, size: 30, colour: c.primaryText),
                      const SizedBox(height: 12),
                      Text('Add your pictures', style: context.text(16, weight: 700)),
                      const SizedBox(height: 4),
                      Text('JPG, PNG or WebP up to $maxPictureMb MB each. Add detail shots and a photo of the piece in a room.', textAlign: TextAlign.center, style: context.text(14, colour: c.muted)),
                    ])
                  else
                    Expanded(
                      child: Center(
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: cover != null ? AspectRatio(aspectRatio: cover.width / cover.height, child: Picture(cover.url)) : Image.memory(d.files.first.bytes, cacheWidth: 1200, fit: BoxFit.contain),
                        ),
                      ),
                    ),
                  if (d.room > 0) Button('Choose files', small: true, kind: Btn.soft, onTap: add),
                ]),
              ),
            ),
          ),
        ),
      ),
      if (!empty)
        Wrap(spacing: 12, runSpacing: 12, children: [
          for (final (i, image) in d.images.indexed) _small(context, Picture(image.url), cover: i == 0, remove: () => onRemove(image.id!)),
          for (final (i, file) in d.files.indexed)
            _small(context, Image.memory(file.bytes, cacheWidth: 240, fit: BoxFit.cover), cover: d.images.isEmpty && i == 0, isNew: true, remove: () => d.set(() => d.files = [...d.files]..removeAt(i))),
        ]),
      OriginalNote(file: d.files.firstOrNull, asIs: d.look.asIs, selling: d.sellsDigital),
    ]);
  }

  Widget _small(BuildContext context, Widget picture, {required bool cover, bool isNew = false, required VoidCallback remove}) => Container(
        width: 80,
        height: 80,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(16)),
        foregroundDecoration: isNew ? BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: context.c.main.withValues(alpha: 0.5), width: 2)) : null,
        child: Stack(fit: StackFit.expand, children: [
          picture,
          if (cover)
            Positioned(
              left: 4,
              bottom: 4,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.9), borderRadius: BorderRadius.circular(99)),
                child: Text('Cover', style: context.text(10, weight: 700, colour: const Color(0xFF14122E))),
              ),
            ),
          Positioned(
            right: 0,
            top: 0,
            child: Tap(
              label: 'Remove picture',
              radius: 99,
              onTap: remove,
              child: Padding(
                padding: const EdgeInsets.all(4),
                child: Container(padding: const EdgeInsets.all(5), decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white.withValues(alpha: 0.9)), child: const Ico(TIcons.trash, size: 14, colour: Color(0xFFB4233A))),
              ),
            ),
          ),
        ]),
      );
}
