import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';

import '../../core/api/api.dart';
import '../../core/api/api_error.dart';
import '../../core/config.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/session.dart';

typedef SignInWays = ({bool google, int codeLength});

/// The ways in that the server offers this app.
final signInWaysProvider = FutureProvider.autoDispose<SignInWays>((ref) async {
  final j = await ref.watch(apiProvider).get<Json>('/auth/providers');
  // An app's own way through Google. A browser has to be on the site's own address for it.
  final google = kIsWeb ? j['google'] == true && Uri.base.origin == Uri.parse(Config.siteUrl).origin : j['googleApp'] == true;
  return (google: google, codeLength: j['codeLength'] as int? ?? 6);
});

/// Signing in, for the pages. Each way answers whether the member is new. The API client keeps the
/// session the server answers with.
class SignIn {
  SignIn(this._ref);
  final WidgetRef _ref;
  Api get _api => _ref.read(apiProvider);

  static const _scheme = 'tulio';

  Future<void> sendCode(String email) => _api.post<Object?>('/auth/email-code', {'email': email});

  Future<bool> withCode(String email, String code, {required bool trust}) async {
    final answer = await _api.post<Json>('/auth/email-code/verify', {'email': email, 'code': code, 'trust': trust});
    return _done(answer);
  }

  /// Null: the person closed the Google page. The browser only brings back a short-lived code, which is
  /// worth nothing without the secret that never left the app.
  Future<bool?> withGoogle({required bool trust}) async {
    final random = Random.secure();
    final secret = _plain(List.generate(48, (_) => random.nextInt(256)));
    final challenge = _plain(sha256.convert(ascii.encode(secret)).bytes);
    final String back;
    try {
      back = await FlutterWebAuth2.authenticate(url: '${Config.siteUrl}/api/auth/google${qs({'app': challenge})}', callbackUrlScheme: _scheme);
    } on PlatformException catch (e) {
      if (e.code == 'CANCELED') return null;
      rethrow;
    }
    final answer = Uri.parse(back).queryParameters;
    if (answer['error'] case final error?) throw ApiError(400, error);
    return _done(await _api.post<Json>('/auth/google/app', {'code': answer['code'] ?? '', 'verifier': secret, 'trust': trust}));
  }

  Future<bool> _done(Json answer) async {
    await _ref.read(sessionProvider.notifier).refresh();
    return answer['isNew'] == true;
  }

  static String _plain(List<int> bytes) => base64UrlEncode(bytes).replaceAll('=', '');
}
