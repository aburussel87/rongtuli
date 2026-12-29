import 'dart:typed_data';

import 'bytes.dart';

enum KeyKind {
  /// A member's recovery key.
  recovery('TR'),

  /// The key of one artwork.
  artwork('TA');

  const KeyKind(this.letters);
  final String letters;
}

const _letters = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const _bytes = 20, _length = 36;

Uint8List newWrittenKey() => randomBytes(_bytes);

/// The 20 bytes and 20 bits that catch typing mistakes, 5 bits to a letter.
Future<String> _write(KeyKind kind, Uint8List key) async {
  final all = joined([key, (await sha256(joined([text('tulio/1/written|${kind.letters}|'), key]))).sublist(0, 3), [0]]);
  final out = StringBuffer();
  for (var bit = 0; bit < _length * 5; bit += 5) {
    final two = all[bit >> 3] << 8 | all[(bit >> 3) + 1];
    out.write(_letters[two >> (11 - (bit & 7)) & 31]);
  }
  return out.toString();
}

Future<String> writeKey(KeyKind kind, Uint8List key) async {
  final s = await _write(kind, key);
  return [kind.letters, for (var i = 0; i < _length; i += 4) s.substring(i, i + 4)].join('-');
}

/// Reads a key somebody typed or pasted. Null: a mistake in it, or another kind of key.
Future<Uint8List?> readKey(KeyKind kind, String written) async {
  var s = written.toUpperCase().replaceAll(RegExp('[^0-9A-Z]'), '');
  if (s.length == _length + 2 && s.startsWith(kind.letters)) s = s.substring(2);
  s = s.replaceAll('O', '0').replaceAll(RegExp('[IL]'), '1');
  if (s.length != _length) return null;
  final key = Uint8List(_bytes);
  for (var i = 0; i < _bytes * 8; i++) {
    final value = _letters.indexOf(s[i ~/ 5]);
    if (value < 0) return null;
    if ((value >> (4 - i % 5)) & 1 == 1) key[i >> 3] |= 128 >> (i & 7);
  }
  return await _write(kind, key) == s ? key : null;
}
