import 'dart:typed_data';

import '../../../core/api/api.dart';
import '../../../core/files.dart';
import '../../artworks/picture_look.dart';
import '../sent_copy.dart';

typedef MadePicture = ({Uint8List bytes, int width, int height});

/// One picture as visitors get it, made by the server: of one just chosen (`file`) or one on Tulio (`imageId`).
Future<MadePicture> visitorPicture(Api api, PictureLook look, {required bool paid, PickedFile? file, String? imageId}) async {
  final bytes = await api.formBytes(
    '/artworks/picture-preview',
    fields: {
      for (final MapEntry(:key, :value) in look.toJson().entries) key: '$value',
      'paid': '$paid',
      if (file == null) 'imageId': imageId!,
    },
    // No larger than it will be shown: this goes out again with every change.
    files: [if (file != null) partOf('image', (await copyToSend(file, asIs: look.asIs, side: look.asIs ? PictureLook.maxSize : look.size)).file)],
  );
  final (width, height) = await pixelsOf(bytes);
  return (bytes: bytes, width: width, height: height);
}
