import 'package:material_ui/material_ui.dart';

import '../../widgets/icons.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/button.dart';
import 'models.dart';

/// The picture alone on the screen, to pinch and move. There is nothing to save or share here.
void showFullPicture(BuildContext context, ArtImage image, String title) => showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Close',
      barrierColor: const Color(0xF20B0A12),
      transitionDuration: const Duration(milliseconds: 200),
      transitionBuilder: (_, animation, _, child) => FadeTransition(opacity: animation, child: child),
      pageBuilder: (context, _, _) => Stack(children: [
        Positioned.fill(
          child: InteractiveViewer(
            maxScale: 5,
            child: Center(child: AspectRatio(aspectRatio: image.width / image.height, child: Picture(image.url, alt: title, fit: BoxFit.contain))),
          ),
        ),
        Positioned(
          right: 12,
          top: 12 + MediaQuery.paddingOf(context).top,
          child: IconTap(label: 'Close', onTap: () => Navigator.of(context).pop(), child: const Ico(TIcons.close, size: 24, colour: Colors.white)),
        ),
      ]),
    );
