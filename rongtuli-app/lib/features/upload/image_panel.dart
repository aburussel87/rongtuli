import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import 'draft.dart';
import 'original_note.dart';
import 'supporting_pictures.dart';

/// The main picture, the supporting ones, and what happens to them.
/// `onRemove` takes a stored one off Tulio, `onMain` puts it first; null while something else is going on.
class ImagePanel extends ConsumerWidget {
  const ImagePanel(this.d, {super.key, required this.onRemove, required this.onMain});
  final ArtworkDraft d;
  final ValueChanged<String>? onRemove, onMain;

  List<FormPicture> get _pictures => [
        for (final image in d.images)
          FormPicture(
            small: Picture(image.url),
            large: AspectRatio(aspectRatio: image.width / image.height, child: Picture(image.url)),
            fresh: false,
            remove: onRemove == null ? null : () => onRemove!(image.id!),
            makeMain: onMain == null ? null : () => onMain!(image.id!),
          ),
        for (final file in d.files)
          FormPicture(
            small: Image.memory(file.bytes, cacheWidth: 240, fit: BoxFit.cover),
            large: Image.memory(file.bytes, cacheWidth: 1200, fit: BoxFit.contain),
            fresh: true,
            remove: () => d.set(() => d.files = [for (final f in d.files) if (f != file) f]),
            makeMain: () => d.makeMain(file),
          ),
      ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    Future<void> add() async {
      if (d.room < 1) return;
      final picked = await pickPictures(ref, most: d.room, tooMany: 'An artwork has one main picture and up to ${ArtworkDraft.mostSupporting} supporting pictures.');
      if (picked.isNotEmpty) d.set(() => d.files = [...d.files, ...picked.take(d.room)]);
    }

    final pictures = _pictures;
    final main = pictures.firstOrNull;
    return Stacked([
      ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 560),
        child: AspectRatio(
          aspectRatio: 4 / 5,
          child: Container(
            decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(28)),
            child: main == null
                ? Tap(
                    label: 'Choose pictures',
                    radius: 28,
                    onTap: add,
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: ExcludeSemantics(
                        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                          Ico(TIcons.upload, size: 30, colour: c.primaryText),
                          const SizedBox(height: 12),
                          Text('Add your main picture', style: context.text(16, weight: 700)),
                          const SizedBox(height: 4),
                          Text('JPG, PNG or WebP up to $maxPictureMb MB each. You can add up to ${ArtworkDraft.mostSupporting} supporting pictures with it.', textAlign: TextAlign.center, style: context.text(14, colour: c.muted)),
                          const SizedBox(height: 16),
                          Button('Choose files', small: true, kind: Btn.soft, onTap: add),
                        ]),
                      ),
                    ),
                  )
                : Stack(fit: StackFit.expand, children: [
                    Padding(
                      padding: const EdgeInsets.all(24),
                      child: Center(child: ClipRRect(borderRadius: BorderRadius.circular(16), child: main.large)),
                    ),
                    Positioned(left: 16, top: 16, child: Pill('Main picture', fill: Colors.white.withValues(alpha: 0.9), colour: const Color(0xFF14122E))),
                    Positioned(right: 12, top: 12, child: RemovePicture('Remove main picture', size: 16, onTap: main.remove)),
                  ]),
          ),
        ),
      ),
      SupportingPictures(pictures.skip(1).toList(), newCanLead: d.images.isEmpty, onAdd: main == null ? null : add),
      OriginalNote(file: d.files.firstOrNull, asIs: d.look.asIs, locked: d.locked),
    ]);
  }
}
