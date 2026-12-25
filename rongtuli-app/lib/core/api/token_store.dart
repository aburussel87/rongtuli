import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// The session of the installed app, in the phone's own safe (Keychain or Keystore).
/// Browsers don't need it: there the API's cookie does the work, out of reach of any script.
class TokenStore {
  static const _key = 'session';
  final _safe = const FlutterSecureStorage();
  String? _token;

  String? get token => _token;

  Future<void> load() async {
    if (kIsWeb) return;
    try {
      _token = await _safe.read(key: _key);
    } catch (_) {
      // A restored backup can't be opened on a new phone: sign in again.
      await _safe.deleteAll().catchError((_) {});
    }
  }

  Future<void> save(String? token) async {
    if (kIsWeb || token == _token) return;
    _token = token;
    await (token == null ? _safe.delete(key: _key) : _safe.write(key: _key, value: token));
  }
}
