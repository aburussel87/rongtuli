import '../../core/files.dart';
import '../artworks/picture_look.dart';

final _made = {true: Expando<(int, Future<PictureCopy>)>(), false: Expando<(int, Future<PictureCopy>)>()};

/// What is sent instead of the artist's file: a copy made on this device, so the original never leaves it.
/// A picture they already prepared (`asIs`) goes as it is when it fits. The last copy of each is kept.
Future<PictureCopy> copyToSend(PickedFile file, {required bool asIs, int side = PictureLook.maxSize}) {
  final kept = _made[asIs]!;
  if (kept[file.bytes] case (final made, final copy) when made == side) return copy;
  final copy = copyOf(file, side, always: !asIs).onError((_, _) {
    kept[file.bytes] = null;
    throw FormatException('${file.name} could not be read. Try saving it again as JPG or PNG.');
  });
  kept[file.bytes] = (side, copy);
  return copy;
}
