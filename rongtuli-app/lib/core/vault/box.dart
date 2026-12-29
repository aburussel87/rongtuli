import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';

import 'bytes.dart';

const _version = 1;

/// Locked with another key, changed on the way, or made by a newer version.
class CantOpen implements Exception {
  const CantOpen([this.message = 'This can’t be opened with that key']);
  final String message;

  @override
  String toString() => message;
}

final aes = AesGcm.with256bits();

Future<Uint8List> box(List<int> key, List<int> plain, String about) async {
  final iv = randomBytes(12);
  final locked = await aes.encrypt(plain, secretKey: SecretKey(key), nonce: iv, aad: text(about));
  return joined([
    [_version],
    iv,
    locked.cipherText,
    locked.mac.bytes,
  ]);
}

Future<Uint8List> unbox(List<int> key, Uint8List boxed, String about) async {
  if (boxed.length < 29 || boxed[0] != _version) throw const CantOpen();
  try {
    final end = boxed.length - 16;
    final plain = await aes.decrypt(SecretBox(boxed.sublist(13, end), nonce: boxed.sublist(1, 13), mac: Mac(boxed.sublist(end))), secretKey: SecretKey(key), aad: text(about));
    return Uint8List.fromList(plain);
  } on SecretBoxAuthenticationError {
    throw const CantOpen();
  }
}

final _x = X25519();

Future<Uint8List> publicOf(List<int> secret) async => Uint8List.fromList((await (await _x.newKeyPairFromSeed(secret)).extractPublicKey()).bytes);

/// Refuses points that give the same secret for everybody.
Future<Uint8List> _agree(List<int> secret, List<int> other) async {
  final shared = await _x.sharedSecretKey(keyPair: await _x.newKeyPairFromSeed(secret), remotePublicKey: SimplePublicKey(other, type: KeyPairType.x25519));
  final bytes = await shared.extractBytes();
  if (other.length != 32 || bytes.every((b) => b == 0)) throw const CantOpen('This public key is not valid');
  return Uint8List.fromList(bytes);
}

Future<Uint8List> _sealKey(List<int> shared, List<int> from, List<int> to) => hkdf(shared, joined([from, to]), 'tulio/1/seal');

/// Locks something so only the owner of the public key `to` can open it.
Future<Uint8List> seal(List<int> to, List<int> plain, String about) async {
  final secret = randomBytes(32);
  final from = await publicOf(secret);
  return joined([
    [_version],
    from,
    await box(await _sealKey(await _agree(secret, to), from, to), plain, about),
  ]);
}

Future<Uint8List> unseal(List<int> secret, Uint8List sealed, String about) async {
  if (sealed.length < 62 || sealed[0] != _version) throw const CantOpen();
  final from = sealed.sublist(1, 33);
  return unbox(await _sealKey(await _agree(secret, from), from, await publicOf(secret)), sealed.sublist(33), about);
}
