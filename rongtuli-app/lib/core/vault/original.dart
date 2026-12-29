import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/foundation.dart' show compute;

import '../data/json.dart';
import 'account_keys.dart';
import 'box.dart';
import 'bytes.dart';
import 'locked_file.dart';
import 'written_key.dart';

typedef FileFacts = ({String name, String type, int size, String sha256});

/// What the API keeps about an original. None of it opens the file.
class LockedOriginal {
  const LockedOriginal({required this.id, required this.lock, required this.about, required this.envelope});
  LockedOriginal.fromJson(Json j) : this(id: j['id'] as String, lock: j['lock'] as String, about: j['about'] as String, envelope: j['envelope'] as String);

  /// `lock`: the file key, locked with the artwork key. `envelope`: the artwork key, sealed for the owner's account.
  final String id, lock, about, envelope;
}

typedef NewOriginal = ({LockedOriginal locked, String proofHash, String signature, Uint8List file, String artworkKey});

/// Shows the API that we have the artwork key, without telling it the key.
Future<Uint8List> proofOf(Uint8List artworkKey, String id) => hkdf(artworkKey, text(id), 'tulio/1/proof');

String _forOwner(String id, String userId) => 'tulio/1/owner|$id|$userId';
Future<String> sealForOwner(Uint8List artworkKey, String id, AccountKeys owner) async => b64(await seal(owner.publicX, artworkKey, _forOwner(id, owner.userId)));

/// Locks the artist's file on this device. `artworkKey` is what they write down.
Future<NewOriginal> lockOriginal(AccountKeys owner, String artworkId, {required String name, required String type, required Uint8List bytes}) async {
  final id = newId();
  final (fileKey, artworkKey) = (randomBytes(32), newWrittenKey());
  // The heavy part, away from the screen.
  final (locked, plainHash, lockedHash) = await compute(_lock, (bytes, fileKey, id));
  final facts = jsonEncode({'name': name, 'type': type, 'size': bytes.length, 'sha256': plainHash});
  final about = await box(await hkdf(fileKey, text(id), 'tulio/1/about'), text(facts), 'tulio/1/about|$id');
  final proofHash = hex(await sha256(await proofOf(artworkKey, id)));
  return (
    locked: LockedOriginal(
      id: id,
      lock: b64(await box(await hkdf(artworkKey, text(id), 'tulio/1/lock'), fileKey, 'tulio/1/lock|$id')),
      about: b64(about),
      envelope: await sealForOwner(artworkKey, id, owner),
    ),
    proofHash: proofHash,
    signature: await owner.sign(['tulio/1/create', id, artworkId, owner.userId, lockedHash, proofHash, hex(await sha256(about))]),
    file: locked,
    artworkKey: await writeKey(KeyKind.artwork, artworkKey),
  );
}

Future<(Uint8List, String, String)> _lock((Uint8List, Uint8List, String) job) async {
  final (bytes, fileKey, id) = job;
  final locked = await lockFile(bytes, fileKey, id);
  return (locked, hex(await sha256(bytes)), hex(await sha256(locked)));
}

/// The artwork key from the owner's own envelope.
Future<Uint8List> artworkKeyFor(AccountKeys owner, LockedOriginal o) => unseal(owner.x, unb64(o.envelope), _forOwner(o.id, owner.userId));
Future<Uint8List> fileKeyOf(Uint8List artworkKey, LockedOriginal o) async => unbox(await hkdf(artworkKey, text(o.id), 'tulio/1/lock'), unb64(o.lock), 'tulio/1/lock|${o.id}');

Future<FileFacts> factsOf(Uint8List fileKey, LockedOriginal o) async {
  final j = jsonDecode(utf8.decode(await unbox(await hkdf(fileKey, text(o.id), 'tulio/1/about'), unb64(o.about), 'tulio/1/about|${o.id}'))) as Json;
  return (name: j['name'] as String, type: j['type'] as String, size: j['size'] as int, sha256: j['sha256'] as String);
}

/// Opens the locked file and checks that it is the one the owner locked.
Future<({FileFacts facts, Uint8List bytes})> openOriginal(Uint8List fileKey, LockedOriginal o, Uint8List locked) async {
  final facts = await factsOf(fileKey, o);
  final (bytes, hash) = await compute(_open, (locked, fileKey, o.id));
  if (bytes.length != facts.size || hash != facts.sha256) throw const CantOpen('This file is not the one that was locked');
  return (facts: facts, bytes: bytes);
}

Future<(Uint8List, String)> _open((Uint8List, Uint8List, String) job) async {
  final (locked, fileKey, id) = job;
  final bytes = await openFile(locked, fileKey, id);
  return (bytes, hex(await sha256(bytes)));
}
