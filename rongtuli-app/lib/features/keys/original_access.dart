import 'dart:typed_data';

import '../../core/api/api.dart';
import '../../core/data/json.dart';
import '../../core/vault/account_keys.dart';
import '../../core/vault/box.dart';
import '../../core/vault/bytes.dart';
import '../../core/vault/original.dart';
import '../../core/vault/written_key.dart';

/// The account keys here don't open it: the member has to type the artwork key once.
class NeedsArtworkKey extends CantOpen {
  const NeedsArtworkKey(super.message);
}

/// `written`: the artwork key, to write down again.
typedef OpenedOriginal = ({FileFacts facts, Uint8List bytes, String written});

/// The keys to an original I own. `typed`: the artwork key, when the account keys are newer than the original.
Future<({LockedOriginal o, Uint8List key, Uint8List fileKey, String proof})> unlockOriginal(Api api, String artworkId, AccountKeys keys, {String? typed}) async {
  final j = await api.get<Json>('/artworks/$artworkId/original');
  final sealed = j['envelope'] as String?;
  final o = LockedOriginal.fromJson({...j, 'envelope': sealed ?? ''});
  final Uint8List key;
  if (typed != null) {
    key = await readKey(KeyKind.artwork, typed) ?? (throw const NeedsArtworkKey('That isn’t an artwork key. Check every letter: it starts with TA and has 9 groups of 4.'));
  } else if (sealed != null) {
    key = await artworkKeyFor(keys, o);
  } else {
    throw const NeedsArtworkKey('');
  }
  final Uint8List fileKey;
  try {
    fileKey = await fileKeyOf(key, o);
  } on CantOpen {
    throw const NeedsArtworkKey('This is not the key of this artwork.');
  }
  final proof = b64(await proofOf(key, o.id));
  // From now on the new account keys open it by themselves.
  if (sealed == null) await api.put<Object?>('/originals/${o.id}/envelope', {'proof': proof, 'envelope': await sealForOwner(key, o.id, keys)});
  return (o: o, key: key, fileKey: fileKey, proof: proof);
}

/// Gets the locked file and opens it on this device.
Future<OpenedOriginal> fetchOriginal(Api api, String artworkId, AccountKeys keys, {String? typed}) async {
  final (:o, :key, :fileKey, :proof) = await unlockOriginal(api, artworkId, keys, typed: typed);
  final opened = await openOriginal(fileKey, o, await api.postBytes('/originals/${o.id}/file', {'proof': proof}));
  return (facts: opened.facts, bytes: opened.bytes, written: await writeKey(KeyKind.artwork, key));
}
