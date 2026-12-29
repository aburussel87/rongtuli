import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';

/// The same steps as the website's `lib/vault`. Both follow crypto/PROTOCOL.md.

final _random = Random.secure();
Uint8List randomBytes(int length) => Uint8List.fromList([for (var i = 0; i < length; i++) _random.nextInt(256)]);

Uint8List text(String s) => utf8.encode(s);

Uint8List joined(List<List<int>> parts) {
  final out = BytesBuilder(copy: false);
  parts.forEach(out.add);
  return out.takeBytes();
}

String hex(List<int> b) => [for (final x in b) x.toRadixString(16).padLeft(2, '0')].join();

/// base64url without padding.
String b64(List<int> b) => base64Url.encode(b).replaceAll('=', '');
Uint8List unb64(String s) => base64Url.decode(base64Url.normalize(s));

Future<Uint8List> sha256(List<int> b) async => Uint8List.fromList((await Sha256().hash(b)).bytes);

Future<Uint8List> hkdf(List<int> secret, List<int> salt, String info) async =>
    Uint8List.fromList(await (await Hkdf(hmac: Hmac.sha256(), outputLength: 32).deriveKey(secretKey: SecretKey(secret), nonce: salt, info: text(info))).extractBytes());

/// A random (version 4) UUID.
String newId() {
  final b = randomBytes(16);
  b[6] = b[6] & 0x0f | 0x40;
  b[8] = b[8] & 0x3f | 0x80;
  final h = hex(b);
  return [h.substring(0, 8), h.substring(8, 12), h.substring(12, 16), h.substring(16, 20), h.substring(20)].join('-');
}
