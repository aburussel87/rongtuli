import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:http/http.dart' as http;

import '../../core/config.dart';
import 'unseal.dart';

final _http = http.Client();

/// A sealed artwork picture. It is opened in memory only: there is no file or link to save, as on the
/// website. Pictures the artist gives away are normal images and don't come through here.
@immutable
class SealedImage extends ImageProvider<SealedImage> {
  const SealedImage(this.url);
  final String url;

  /// The address without its signature, which changes every day.
  String get _name => url.split('?').first;

  static bool isSealed(String url) {
    final path = url.split('?').first;
    return path.contains('/pictures/') && !path.endsWith('.webp');
  }

  @override
  Future<SealedImage> obtainKey(ImageConfiguration configuration) => SynchronousFuture(this);

  @override
  ImageStreamCompleter loadImage(SealedImage key, ImageDecoderCallback decode) => MultiFrameImageStreamCompleter(codec: _load(decode), scale: 1);

  Future<ui.Codec> _load(ImageDecoderCallback decode) async {
    final address = Config.requestBase.resolve(url);
    final ours = address.host == Config.requestBase.host;
    final res = await _http.get(address, headers: {
      if (ours) 'X-Requested-With': 'fetch',
      // The picture server only answers Tulio's own pages. A browser says this by itself.
      if (!kIsWeb) 'Origin': Config.siteUrl,
    });
    if (res.statusCode != 200) throw NetworkImageLoadException(statusCode: res.statusCode, uri: address);
    return decode(await ui.ImmutableBuffer.fromUint8List(unseal(res.bodyBytes)));
  }

  @override
  bool operator ==(Object other) => other is SealedImage && other._name == _name;

  @override
  int get hashCode => _name.hashCode;
}
