import 'dart:typed_data';

/// Undoes `seal` in backend/src/artworks/seal.util.ts: the first 16 bytes are the key.
Uint8List unseal(Uint8List sealed) {
  final out = Uint8List(sealed.length - 16);
  for (var i = 0; i < out.length; i++) {
    out[i] = sealed[i + 16] ^ sealed[i & 15] ^ ((i * 31) & 255);
  }
  return out;
}
