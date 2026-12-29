import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test('the shared texts are the website’s: run node tool/sync_content.mjs', () {
    for (final file in Directory('../frontend/src/content').listSync().whereType<File>()) {
      final name = file.uri.pathSegments.last;
      expect(File('assets/content/$name').readAsBytesSync(), file.readAsBytesSync(), reason: name);
    }
  });
}
