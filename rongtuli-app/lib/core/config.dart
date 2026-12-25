import 'package:flutter/foundation.dart';

/// Where the app talks to. Release builds use the live site, everything else this computer.
/// build.sh takes both from .env.prod; `flutter run --dart-define-from-file=.env.prod` does too.
abstract final class Config {
  static const _api = String.fromEnvironment('API_URL');
  static const _site = String.fromEnvironment('SITE_URL');

  /// The API itself. The live connection always goes here.
  static const apiUrl = _api != '' ? _api : (kReleaseMode ? 'https://api.tulio.bd' : 'http://localhost:4000');

  /// The website: links people share, and what the app gives as its origin.
  static const siteUrl = _site != '' ? _site : (kReleaseMode ? 'https://tulio.bd' : 'http://localhost:3000');

  /// In a browser every request goes through the page's own address, as on the website, so the
  /// session cookie stays first-party. An app goes to the API directly.
  static final Uri requestBase = kIsWeb ? Uri.base.resolve('/') : Uri.parse('$apiUrl/');
}
