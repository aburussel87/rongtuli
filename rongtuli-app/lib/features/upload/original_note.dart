import 'package:material_ui/material_ui.dart';

import '../../core/files.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../plan/check_list.dart';
import 'sent_copy.dart';

/// Tells artists what happens to their picture, with the real numbers of the one they chose.
class OriginalNote extends StatelessWidget {
  const OriginalNote({super.key, required this.file, required this.asIs, required this.selling});
  final PickedFile? file;
  final bool asIs, selling;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: c.goodSoft.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(16)),
      child: Stacked(gap: 8, [
        Row(spacing: 8, children: [Ico(TIcons.shield, size: 18, colour: c.goodText), Expanded(child: Text('Your original stays with you', style: context.text(14, weight: 700)))]),
        if (file case final f?)
          FutureBuilder(
            future: copyToSend(f, asIs: asIs),
            builder: (context, copy) {
              final sent = copy.connectionState == ConnectionState.done ? copy.data : null;
              if (sent == null) return const SizedBox.shrink();
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(12)),
                child: Prose(identical(sent.file.bytes, f.bytes)
                    ? 'Sent as it is: ${fileSize(f.bytes.length)}'
                    : 'Your file: **${fileSize(f.bytes.length)}**, stays on your device. Sent to us: **${sent.width} × ${sent.height} px, ${fileSize(sent.file.bytes.length)}**'),
              );
            },
          ),
        CheckList([
          asIs ? 'We get only the picture you prepared. Anything larger than 2000 px is made smaller on your device first.' : 'Your device makes a copy of at most 2000 px. Only that copy is sent to us.',
          'Hidden data, such as where the photo was taken, is removed.',
          'We never use your art to train AI, and you keep the copyright.',
          'Delete the artwork and its files are deleted too.',
        ]),
        if (selling) Text('Only the artwork file you add under “Digital download” is stored in full. It stays private, and only people who buy it can download it.', style: context.text(14, colour: c.ink2)),
        const Prose('[How we treat your art](/legal/licensing)', size: 12),
      ]),
    );
  }
}
