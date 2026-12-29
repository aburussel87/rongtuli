import 'package:material_ui/material_ui.dart';

import '../../widgets/picture/picture.dart';
import '../../widgets/picture/private_picture.dart';
import 'models.dart';

/// An artwork alone on the screen. There is nothing to save or share here.
void showFullPicture(BuildContext context, ArtImage image, String title) =>
    showPicture(context, AspectRatio(aspectRatio: image.width / image.height, child: Picture(image.url, bytes: image.bytes, alt: title, fit: BoxFit.contain)));
