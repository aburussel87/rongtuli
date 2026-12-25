import 'package:material_ui/material_ui.dart';

import '../../../core/files.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';

/// The photos and files about to be sent, each with a button to take it out.
class PickedFiles extends StatelessWidget {
  const PickedFiles(this.files, {super.key, required this.onRemove});
  final List<PickedFile> files;
  final ValueChanged<int> onRemove;

  @override
  Widget build(BuildContext context) => files.isEmpty
      ? const SizedBox.shrink()
      : Padding(
          padding: const EdgeInsets.fromLTRB(4, 0, 4, 8),
          child: Wrap(spacing: 8, runSpacing: 8, children: [for (final (i, f) in files.indexed) _one(context, i, f)]),
        );

  Widget _one(BuildContext context, int i, PickedFile f) {
    final c = context.c;
    final photo = isPhoto(f.bytes);
    return Container(
      height: 64,
      constraints: BoxConstraints(maxWidth: photo ? 64 : 192),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: c.page, borderRadius: BorderRadius.circular(12), border: Border.all(color: c.line)),
      child: Stack(children: [
        if (photo)
          Positioned.fill(child: Image.memory(f.bytes, cacheWidth: 256, fit: BoxFit.cover, semanticLabel: f.name))
        else
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 28, 0),
            child: Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [
              Ico(TIcons.fileIcon, size: 18, colour: c.muted),
              Flexible(
                child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(f.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, weight: 500)),
                  Text(fileSize(f.bytes.length), style: context.text(10, colour: c.muted)),
                ]),
              ),
            ]),
          ),
        Positioned(
          right: 0,
          top: 0,
          child: Tap(
            label: 'Remove ${f.name}',
            onTap: () => onRemove(i),
            child: Padding(
              // A finger needs more room than the mark itself.
              padding: const EdgeInsets.fromLTRB(10, 2, 2, 10),
              child: Container(width: 20, height: 20, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: night.withValues(alpha: 0.7)), child: const Ico(TIcons.close, size: 12, colour: Colors.white)),
            ),
          ),
        ),
      ]),
    );
  }
}
