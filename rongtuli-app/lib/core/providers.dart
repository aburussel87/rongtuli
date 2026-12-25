import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api/api.dart';
import 'api/token_store.dart';
import 'live/topics.dart';
import 'session.dart';

/// Filled in main.dart, before the first screen.
final tokensProvider = Provider<TokenStore>((ref) => throw UnimplementedError());
final prefsProvider = Provider<SharedPreferences>((ref) => throw UnimplementedError());

final apiProvider = Provider((ref) => Api(ref.watch(tokensProvider)));

extension Fetch on Ref {
  /// Loads something for a screen. It loads again when another member signs in, or when the server
  /// says one of `topics` changed, and stays for five minutes after the last screen using it closes.
  Future<T> fetch<T>(String path, {List<String> topics = const []}) {
    watch(memberIdProvider);
    for (final topic in topics) {
      watch(topicProvider(topic));
    }
    _keepFor(const Duration(minutes: 5));
    return watch(apiProvider).get<T>(path);
  }

  void _keepFor(Duration time) {
    final link = keepAlive();
    Timer? timer;
    onCancel(() => timer = Timer(time, link.close));
    onResume(() => timer?.cancel());
    onDispose(() => timer?.cancel());
  }
}
