import 'package:material_ui/material_ui.dart';

import '../../core/files.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../plan/check_list.dart';
import '../artworks/picture_look.dart';
import 'draft.dart';
import 'sent_copy.dart';

/// Tells artists what happens to their picture, with the real numbers of the one they chose.
class OriginalNote extends StatelessWidget {
  const OriginalNote({super.key, required this.file, required this.asIs, required this.locked});
  final PickedFile? file;
  final bool asIs, locked;

  @override
  Widget build(BuildContext context) {
    final (c, most) = (context.c, locked ? ArtworkDraft.lockedSize : PictureLook.maxSize);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: c.goodSoft.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(16)),
      child: Stacked(gap: 8, [
        Row(spacing: 8, children: [Ico(TIcons.shield, size: 18, colour: c.goodText), Expanded(child: Text('Your original stays with you', style: context.text(14, weight: 700)))]),
        if (file case final f?)
          FutureBuilder(
            future: copyToSend(f, asIs: asIs, side: most),
            builder: (context, copy) {
              final sent = copy.connectionState == ConnectionState.done ? copy.data : null;
              if (sent == null) return const SizedBox.shrink();
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(12)),
                child: Prose(identical(sent.file.bytes, f.bytes)
                    ? 'Sent as it is: ${fileSize(f.bytes.length)}'
                    : 'Your file: **${fileSize(f.bytes.length)}**, stays on your device. ${locked ? 'Visible copy' : 'Sent to us'}: **${sent.width} × ${sent.height} px, ${fileSize(sent.file.bytes.length)}**'),
              );
            },
          ),
        CheckList([
          if (locked) 'The full-size original is locked on your device before it is stored. Only its owner’s key opens it, not even we can.',
          asIs ? 'We get only the picture you prepared. Anything larger than $most px is made smaller on your device first.' : 'Your device makes a smaller copy, at most $most px. Only that copy can be seen by us and by visitors.',
          'Hidden data, such as where the photo was taken, is removed.',
          'We never use your art to train AI, and you keep the copyright.',
          'Delete the artwork and its files are deleted too.',
        ]),
        const Prose('[How we treat your art](/legal/licensing)', size: 12),
      ]),
    );
  }
}
