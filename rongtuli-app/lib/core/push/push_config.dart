import 'package:firebase_core/firebase_core.dart';

/// The site's own Firebase web app, from .env.prod. Public values.
abstract final class PushConfig {
  static const _apiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const vapidKey = String.fromEnvironment('FIREBASE_VAPID_KEY');

  static const webReady = _apiKey != '' && vapidKey != '';

  static const web = FirebaseOptions(
    apiKey: _apiKey,
    authDomain: String.fromEnvironment('FIREBASE_AUTH_DOMAIN'),
    projectId: String.fromEnvironment('FIREBASE_PROJECT_ID'),
    storageBucket: String.fromEnvironment('FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID'),
    appId: String.fromEnvironment('FIREBASE_APP_ID'),
  );
}
