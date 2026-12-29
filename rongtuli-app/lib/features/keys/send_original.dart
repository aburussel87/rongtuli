import '../../core/api/api.dart';
import '../../core/files.dart';
import '../../core/vault/account_keys.dart';
import '../../core/vault/original.dart';

/// Locks the full-size file on this device and sends it. `id`: the artwork, or the commission. Returns its key.
Future<String> sendOriginal(Api api, String id, AccountKeys keys, PickedFile file, void Function(String step) onStep) async {
  onStep('Locking your original…');
  final made = await lockOriginal(keys, id, name: file.name, type: 'image/${pictureKind(file.bytes) ?? 'jpeg'}', bytes: file.bytes);
  final o = made.locked;
  await api.form<Object?>(
    '/artworks/$id/original',
    fields: {'id': o.id, 'lock': o.lock, 'about': o.about, 'envelope': o.envelope, 'proofHash': made.proofHash, 'signature': made.signature},
    files: [partOf('file', (name: 'original', bytes: made.file))],
    onProgress: (done) => onStep('Sending the locked original… ${(done * 100).round()}%'),
  );
  return made.artworkKey;
}
