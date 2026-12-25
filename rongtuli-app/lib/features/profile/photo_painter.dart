import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import 'placement.dart';

/// Draws a photo as placed. The same for the screen and for the saved picture, so they can't differ.
class PhotoPainter extends CustomPainter {
  const PhotoPainter(this.image, this.place, this.aspect);
  final ui.Image image;
  final Placement place;
  final double aspect;

  @override
  void paint(Canvas canvas, Size size) {
    final (w, h) = place.drawn(image.width.toDouble(), image.height.toDouble(), aspect);
    canvas
      ..save()
      ..clipRect(Offset.zero & size)
      ..translate(size.width / 2 + place.x * size.width, size.height / 2 + place.y * size.width)
      ..rotate(place.turns * math.pi / 2)
      ..drawImageRect(
        image,
        Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
        Rect.fromCenter(center: Offset.zero, width: w * size.width, height: h * size.width),
        Paint()..filterQuality = FilterQuality.medium,
      )
      ..restore();
  }

  /// Exactly what the frame shows, `width` pixels wide, as a PNG.
  Future<Uint8List> save(int width) async {
    final size = Size(width.toDouble(), (width / aspect).roundToDouble());
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder)..drawRect(Offset.zero & size, Paint()..color = const Color(0xFFFFFFFF));
    paint(canvas, size);
    final picture = recorder.endRecording();
    final made = await picture.toImage(width, size.height.toInt());
    picture.dispose();
    try {
      return (await made.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List();
    } finally {
      made.dispose();
    }
  }

  @override
  bool shouldRepaint(PhotoPainter old) => old.image != image || old.place != place;
}
