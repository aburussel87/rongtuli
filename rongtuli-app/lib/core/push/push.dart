// The website's devices and the server's Firebase library use tokens, so this does too, until all of
// them can move to installation ids together.
// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart' show AppLifecycleListener;
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers.dart';
import '../session.dart';
import 'push_config.dart';

/// Notifications on this device. One shared state for every control (header button, settings), so
/// turning them on in one place updates the others.
enum PushState {
  /// Not set up, not worked out yet, or this device can't: show nothing.
  hidden,

  /// Can be turned on with a tap.
  off,

  /// The person said no: explain how to allow it again.
  blocked,
  on,
}

/// Push through Firebase: Android, iPhone and browsers alike. The server sends; this gives it the
/// device's address, and takes it away again.
class Push extends Notifier<PushState> {
  static const _key = 'tulio.pushToken';

  /// Installed apps only: the question was asked once, and the member turned it off here themselves.
  static const _askedKey = 'tulio.pushAsked', _offKey = 'tulio.pushOff';

  FirebaseMessaging? _messaging;
  StreamSubscription<String>? _renewals;

  @override
  PushState build() {
    final member = ref.watch(memberIdProvider);
    if (member != null) {
      Future.microtask(_start);
      // Back from the phone's settings, where it may have been allowed or taken away.
      final life = kIsWeb ? null : AppLifecycleListener(onShow: _start);
      ref.onDispose(() => life?.dispose());
    }
    ref.onDispose(() => _renewals?.cancel());
    return PushState.hidden;
  }

  String? get _saved => ref.read(prefsProvider).getString(_key);

  /// After sign-in: works out what this device can do. If notifications are on here, registers it again
  /// quietly, for whoever is signed in now. An installed app asks by itself, once; a browser never does:
  /// there the question has to follow a tap.
  Future<void> _start() async {
    try {
      final messaging = await messagingOrNull();
      if (messaging == null || !ref.mounted) return;
      _messaging = messaging;
      final allowed = (await messaging.getNotificationSettings()).authorizationStatus;
      if (!ref.mounted) return;
      if (!kIsWeb) return await _startInstalled(_of(allowed) == PushState.on);
      state = _of(allowed);
      // Allowed but without a saved address: they turned it off here.
      if (state != PushState.on) return;
      if (_saved == null) {
        state = PushState.off;
        return;
      }
      await _register();
    } catch (e) {
      debugPrint('Push: $e');
      // Can still be turned on by hand, in Settings.
      if (ref.mounted && _messaging != null) state = PushState.off;
    }
  }

  Future<void> _startInstalled(bool allowed) async {
    final prefs = ref.read(prefsProvider);
    if (prefs.getBool(_offKey) ?? false) {
      state = PushState.off;
    } else if (allowed) {
      await _register();
      if (ref.mounted) state = PushState.on;
    } else if (prefs.getBool(_askedKey) ?? false) {
      state = PushState.blocked;
    } else {
      // Noted first: the question itself puts the app behind and in front again.
      await prefs.setBool(_askedKey, true);
      await enable();
    }
  }

  PushState _of(AuthorizationStatus status) => switch (status) {
        AuthorizationStatus.authorized || AuthorizationStatus.provisional => PushState.on,
        AuthorizationStatus.denied => PushState.blocked,
        _ => PushState.off,
      };

  Future<void> _register() async {
    final token = await _messaging!.getToken(vapidKey: kIsWeb ? PushConfig.vapidKey : null);
    if (token == null) throw StateError('this device has no address for notifications yet');
    await _send(token);
    _renewals ??= _messaging!.onTokenRefresh.listen((token) {
      if (_saved != null) _send(token).catchError((_) {});
    });
  }

  Future<void> _send(String token) async {
    await ref.read(apiProvider).post<Object?>('/push/devices', {'token': token});
    await ref.read(prefsProvider).setString(_key, token);
  }

  /// Turn on. Call straight from a tap: browsers only show the question then.
  Future<PushState> enable() async {
    final answer = (await _messaging!.requestPermission()).authorizationStatus;
    if (_of(answer) == PushState.on) {
      await _register();
      await ref.read(prefsProvider).remove(_offKey);
      return state = PushState.on;
    }
    return state = answer == AuthorizationStatus.denied ? PushState.blocked : PushState.off;
  }

  /// Turn off on this device only.
  Future<void> disable() async {
    await forget();
    await ref.read(prefsProvider).remove(_key);
    await ref.read(prefsProvider).setBool(_offKey, true);
    state = PushState.off;
    await _messaging?.deleteToken().catchError((_) {});
  }

  /// Before signing out: this device should stop getting the member's notifications. Keeps the choice
  /// for the next sign-in.
  Future<void> forget() async {
    if (_saved case final token?) await ref.read(apiProvider).send<Object?>('DELETE', '/push/devices', {'token': token}).catchError((_) => null);
  }
}

final pushProvider = NotifierProvider<Push, PushState>(Push.new);

/// Firebase, once, or null where push isn't set up.
Future<FirebaseMessaging?> messagingOrNull() => _firebase ??= _initialise();
Future<FirebaseMessaging?>? _firebase;

Future<FirebaseMessaging?> _initialise() async {
  if (kIsWeb && !PushConfig.webReady) return null;
  try {
    // Phones read google-services.json or GoogleService-Info.plist, built into the app.
    await Firebase.initializeApp(options: kIsWeb ? PushConfig.web : null);
    return await FirebaseMessaging.instance.isSupported() ? FirebaseMessaging.instance : null;
  } catch (e) {
    debugPrint('Push is not set up: $e');
    return null;
  }
}
