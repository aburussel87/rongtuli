import 'package:flutter/foundation.dart';

/// What the list of signed-in devices in Settings goes by.
final deviceName = switch (defaultTargetPlatform) {
  TargetPlatform.android => 'TulioApp/1.0 (Android; Mobile)',
  TargetPlatform.iOS => 'TulioApp/1.0 (iPhone; Mobile)',
  _ => 'TulioApp/1.0',
};
