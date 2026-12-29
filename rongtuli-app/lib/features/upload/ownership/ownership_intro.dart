import 'package:material_ui/material_ui.dart';

import '../../../core/nav.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/paint_steps.dart';
import '../../../widgets/ui/ui.dart';

const _steps = [
  (TIcons.lock, 'Your original is locked on your device', 'We store the full-size file locked. Without its key nobody can open it, not even Tulio.'),
  (TIcons.eye, 'Visitors see a small copy', 'At most 1200 px, with a watermark all over it.'),
  (TIcons.keyIcon, 'You get the key', 'We show it once and keep only a fingerprint. Write it down.'),
  (TIcons.reply, 'Selling it means a new owner', 'A buyer pays Tulio first. Then you transfer the artwork: your key stops working, they get a new one, and you get your money.'),
];

/// Pops up when an artist starts uploading digital work: what owning it means here. True: "I understand".
Future<bool> showOwnership(BuildContext page) async =>
    await showModal<bool>(
      page,
      title: 'How owning digital art works',
      wide: true,
      builder: (context) => Stacked(gap: 16, [
        const PaintSteps(_steps),
        const Note('Nobody can open it for you. Also, someone who had the file before may have kept a copy.', title: 'Lose the artwork key and your recovery key, and the original is lost', tone: Tone.warn),
        // The form stays as it is underneath.
        Center(child: TextLink('Learn more', onTap: () {
          Navigator.of(context).pop(false);
          page.open('/learn/ownership');
        })),
        Button('I understand', wide: true, icon: const Ico(TIcons.brush, size: 18), onTap: () => Navigator.of(context).pop(true)),
      ]),
    ) ??
    false;
