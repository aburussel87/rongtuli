import 'package:file_picker/file_picker.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/files.dart';
import '../../core/toasts.dart';

typedef Picked = ({List<PickedFile> files, String? tooBig});

/// Reads what the person chose, leaving out what is larger than `mostMb`. `most`: how many are wanted.
Future<Picked> readPicked(List<PlatformFile> chosen, {required int most, required int mostMb}) async {
  final files = <PickedFile>[];
  String? tooBig;
  // One more than can be sent is enough to know there are too many.
  for (final f in chosen.take(most + 1)) {
    final limit = mostMb * 1024 * 1024;
    // Not read into memory first: it could be a film.
    if ((await f.length() ?? 0) > limit) {
      tooBig ??= f.name;
      continue;
    }
    final bytes = await f.readAsBytes();
    if (bytes.length > limit) {
      tooBig ??= f.name;
    } else {
      files.add((name: f.name, bytes: bytes));
    }
  }
  return (files: files, tooBig: tooBig);
}

/// The largest picture Tulio takes.
const maxPictureMb = 25;

/// Lets the person choose pictures. Anything that isn't one, too large or too many pops up as an error, and
/// the rest is still given. `tooMany`: what to say when more than `most` were chosen.
Future<List<PickedFile>> pickPictures(WidgetRef ref, {int most = 1, String? tooMany}) async {
  final toasts = ref.read(toastsProvider.notifier);
  final chosen = most > 1 ? await FilePicker.pickFiles(type: FileType.image) : [?await FilePicker.pickFile(type: FileType.image)];
  final picked = await readPicked(chosen, most: most, mostMb: maxPictureMb);
  if (picked.tooBig != null) toasts.bad('“${picked.tooBig}” is larger than $maxPictureMb MB');
  if (tooMany != null && picked.files.length > most) toasts.bad(tooMany);
  final good = <PickedFile>[];
  for (final f in picked.files.take(most)) {
    if (const ['jpeg', 'png', 'webp'].contains(pictureKind(f.bytes))) {
      good.add(f);
      continue;
    }
    try {
      good.add(await shrink(f, 4000));
    } catch (_) {
      toasts.bad('Pictures must be JPG, PNG or WebP');
    }
  }
  return good;
}
