import 'dart:math';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';

import 'box.dart';
import 'bytes.dart';

const _version = 1, _header = 28, _tag = 16, _four = 0x100000000;
final _magic = text('TULIOART');

Future<SecretKey> _keyFor(Uint8List fileKey, String id) async => SecretKey(await hkdf(fileKey, text(id), 'tulio/1/file'));

Uint8List _nonce(Uint8List start, int number, bool last) => Uint8List(12)
  ..setAll(0, start)
  ..buffer.asByteData().setUint32(7, number)
  ..[11] = last ? 1 : 0;

Future<Uint8List> lockFile(Uint8List plain, Uint8List fileKey, String id, {int chunk = 1024 * 1024}) async {
  if (plain.isEmpty) throw const CantOpen('This file is empty');
  final start = randomBytes(7);
  final header = Uint8List(_header)..setAll(0, _magic);
  header.buffer.asByteData()
    ..setUint8(8, _version)
    ..setUint32(9, chunk)
    ..setUint32(13, plain.length ~/ _four)
    ..setUint32(17, plain.length % _four);
  header.setAll(21, start);
  final key = await _keyFor(fileKey, id);
  final out = BytesBuilder(copy: false)..add(header);
  for (var at = 0, i = 0; at < plain.length; at += chunk, i++) {
    final end = min(at + chunk, plain.length);
    final part = await aes.encrypt(Uint8List.sublistView(plain, at, end), secretKey: key, nonce: _nonce(start, i, end == plain.length), aad: header);
    out
      ..add(part.cipherText)
      ..add(part.mac.bytes);
  }
  return out.takeBytes();
}

Future<Uint8List> openFile(Uint8List locked, Uint8List fileKey, String id) async {
  const damaged = CantOpen('This file is damaged or locked with another key');
  if (locked.length <= _header + _tag || locked[8] != _version) throw damaged;
  for (var i = 0; i < _magic.length; i++) {
    if (locked[i] != _magic[i]) throw damaged;
  }
  final header = locked.sublist(0, _header);
  final view = header.buffer.asByteData();
  final (chunk, size, start) = (view.getUint32(9), view.getUint32(13) * _four + view.getUint32(17), header.sublist(21));
  // The size is checked before any memory is set aside for it.
  if (chunk == 0 || size == 0 || locked.length != _header + size + (size / chunk).ceil() * _tag) throw damaged;
  final key = await _keyFor(fileKey, id);
  final plain = Uint8List(size);
  for (var at = 0, from = _header, i = 0; at < size; at += chunk, from += chunk + _tag, i++) {
    final length = min(chunk, size - at);
    final part = SecretBox(Uint8List.sublistView(locked, from, from + length), nonce: _nonce(start, i, at + length == size), mac: Mac(locked.sublist(from + length, from + length + _tag)));
    try {
      plain.setAll(at, await aes.decrypt(part, secretKey: key, aad: header));
    } on SecretBoxAuthenticationError {
      throw damaged;
    }
  }
  return plain;
}
