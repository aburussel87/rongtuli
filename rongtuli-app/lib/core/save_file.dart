import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'config.dart';
import 'nav.dart';
import 'providers.dart';
import 'toasts.dart';

/// Downloads what the server sends as a download. A browser does it by itself; an app has to fetch it as the
/// member and ask where to keep it.
Future<void> download(WidgetRef ref, String path, {required String fallback}) =>
    kIsWeb ? launchHere(Config.requestBase.resolve('api$path').toString()) : saveFile(ref, path, fallback: fallback);

/// Saves a private file where the person chooses (browsers: with the other downloads). Without a `name` it
/// keeps the server's.
Future<void> saveFile(WidgetRef ref, String path, {String? name, String fallback = 'file', bool large = true}) async {
  final toasts = ref.read(toastsProvider.notifier);
  final api = ref.read(apiProvider);
  try {
    if (large) toasts.show('Downloading ${name ?? 'your file'}…');
    final file = await api.file(path);
    final saved = await FilePicker.saveFile(fileName: name ?? file.name ?? fallback, bytes: file.bytes);
    if (saved != null && !kIsWeb) toasts.good('Saved');
  } catch (e) {
    toasts.bad(e is Exception && e.toString().isNotEmpty ? e : 'This file couldn’t be saved');
  }
}
