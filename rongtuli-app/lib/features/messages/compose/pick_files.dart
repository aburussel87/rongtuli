import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/files.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/files/pick_files.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../data/models.dart';

/// Lets the person choose what to send. Phones keep photos and files in different places, so there it asks
/// which; a browser's own window shows both.
Future<Picked> pickFiles(BuildContext context) async {
  final photos = kIsWeb || !isTouch ? false : await showModal<bool>(context, title: 'Send', builder: (_) => const _PhotosOrFiles());
  if (photos == null) return (files: const <PickedFile>[], tooBig: null);
  final chosen = await FilePicker.pickFiles(type: photos ? FileType.image : FileType.any);
  return readPicked(chosen, most: maxFiles, mostMb: maxFileMb);
}

class _PhotosOrFiles extends StatelessWidget {
  const _PhotosOrFiles();

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    Widget choice(String label, TulioIcon icon, bool photos) => Expanded(
          child: Tap(
            label: label,
            onTap: () => Navigator.of(context).pop(photos),
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 20),
              decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
              child: Column(spacing: 8, children: [Ico(icon, size: 26, colour: c.primaryText), ExcludeSemantics(child: Text(label, style: context.text(14, weight: 600)))]),
            ),
          ),
        );
    return Row(spacing: 12, children: [choice('Photos', TIcons.images, true), choice('Files', TIcons.fileIcon, false)]);
  }
}
