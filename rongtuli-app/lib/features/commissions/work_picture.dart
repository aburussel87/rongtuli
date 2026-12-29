import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/files.dart';
import '../../core/theme/theme.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';

/// One picture, shown before it is sent.
class WorkPicture extends ConsumerWidget {
  const WorkPicture(this.label, {super.key, required this.file, required this.onPick});
  final String label;
  final PickedFile? file;

  /// Null: it is being sent.
  final ValueChanged<PickedFile>? onPick;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (c, chosen) = (context.c, file);
    return Stacked(gap: 8, [
      Tap(
        label: label,
        radius: 16,
        onTap: onPick == null
            ? null
            : () async {
                final picked = (await pickPictures(ref)).firstOrNull;
                if (picked != null) onPick!(picked);
              },
        child: Container(
          constraints: const BoxConstraints(minHeight: 160),
          width: double.infinity,
          alignment: Alignment.center,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line, width: 2)),
          child: chosen == null
              ? Column(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
                  Ico(TIcons.upload, size: 22, colour: c.primaryText),
                  Text(label, textAlign: TextAlign.center, style: context.text(14, weight: 700)),
                  Text('JPG, PNG or WebP up to $maxPictureMb MB', style: context.text(12, colour: c.muted)),
                ])
              : ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 224),
                  child: ClipRRect(borderRadius: BorderRadius.circular(12), child: Image.memory(chosen.bytes, cacheWidth: 900, fit: BoxFit.contain, semanticLabel: 'The chosen picture')),
                ),
        ),
      ),
      if (chosen != null) Text('${chosen.name} · ${fileSize(chosen.bytes.length)} · tap to change it', style: context.text(12, colour: c.muted)),
    ]);
  }
}
