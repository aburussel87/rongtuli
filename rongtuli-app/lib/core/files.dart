import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

/// A photo or file chosen to be sent.
typedef PickedFile = ({String name, Uint8List bytes});

/// "jpeg", "png", "gif" or "webp", by how the file starts: names can say anything. Null: something else.
String? pictureKind(Uint8List b) {
  bool has(int at, List<int> want) => b.length >= at + want.length && [for (var i = 0; i < want.length; i++) b[at + i] == want[i]].every((x) => x);
  if (has(0, const [0xFF, 0xD8, 0xFF])) return 'jpeg';
  if (has(0, const [0x89, 0x50, 0x4E, 0x47])) return 'png';
  if (has(0, const [0x47, 0x49, 0x46, 0x38])) return 'gif';
  return has(0, const [0x52, 0x49, 0x46, 0x46]) && has(8, const [0x57, 0x45, 0x42, 0x50]) ? 'webp' : null;
}

/// Whether it can be shown as a picture.
bool isPhoto(Uint8List b) => pictureKind(b) != null;

/// A file as one part of a form.
http.MultipartFile partOf(String field, PickedFile file) {
  final kind = pictureKind(file.bytes);
  return http.MultipartFile.fromBytes(field, file.bytes, filename: file.name, contentType: kind == null ? null : MediaType('image', kind));
}

/// A copy of a picture, and how large it is in pixels.
typedef PictureCopy = ({PickedFile file, int width, int height});

/// Makes a picture smaller, at most `side` pixels along its longest side, or changes one the server can't
/// read (iPhones have their own kind) into one it can. The original stays on this device.
Future<PickedFile> shrink(PickedFile file, int side) async => (await copyOf(file, side)).file;

/// As [shrink], also telling the size. `always`: a new copy even when it fits, without the hidden data of the original.
Future<PictureCopy> copyOf(PickedFile file, int side, {bool always = false}) async {
  final buffer = await ui.ImmutableBuffer.fromUint8List(file.bytes);
  var (small, w, h) = (false, 0, 0);
  final codec = await ui.instantiateImageCodecWithSize(buffer, getTargetSize: (width, height) {
    (w, h) = (width, height);
    small = width <= side && height <= side;
    if (small) return const ui.TargetImageSize();
    return width >= height ? ui.TargetImageSize(width: side) : ui.TargetImageSize(height: side);
  });
  try {
    if (!always && small && const ['jpeg', 'png', 'webp'].contains(pictureKind(file.bytes))) return (file: file, width: w, height: h);
    final image = (await codec.getNextFrame()).image;
    try {
      final png = await image.toByteData(format: ui.ImageByteFormat.png);
      return (file: (name: '${file.name.replaceFirst(RegExp(r'\.[^.]*$'), '')}.png', bytes: png!.buffer.asUint8List()), width: image.width, height: image.height);
    } finally {
      image.dispose();
    }
  } finally {
    codec.dispose();
  }
}

/// How many pixels a picture has.
Future<(int width, int height)> pixelsOf(Uint8List bytes) async {
  var size = (0, 0);
  final codec = await ui.instantiateImageCodecWithSize(await ui.ImmutableBuffer.fromUint8List(bytes), getTargetSize: (width, height) {
    size = (width, height);
    return const ui.TargetImageSize(width: 16);
  });
  codec.dispose();
  return size;
}

String fileSize(int bytes) {
  if (bytes < 1024) return '$bytes B';
  if (bytes < 1024 * 1024) return '${(bytes / 1024).round()} KB';
  return '${(bytes / 1024 / 1024).toStringAsFixed(1)} MB';
}
