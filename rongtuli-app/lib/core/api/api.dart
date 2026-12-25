import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../config.dart';
import '../data/json.dart';
import 'api_error.dart';
import 'device_name.dart';
import 'token_store.dart';

/// Every call to the Tulio API. Paths start after /api, as on the website.
class Api {
  Api(this.tokens, {http.Client? client}) : _http = client ?? http.Client();

  final TokenStore tokens;
  final http.Client _http;

  static const _timeout = Duration(seconds: 30);

  Future<T> get<T>(String path) => send<T>('GET', path);
  Future<T> post<T>(String path, [Object? body]) => send<T>('POST', path, body ?? const <String, Object?>{});
  Future<T> patch<T>(String path, Object body) => send<T>('PATCH', path, body);
  Future<T> delete<T>(String path) => send<T>('DELETE', path);

  Future<T> send<T>(String method, String path, [Object? body]) async {
    final request = http.Request(method, url(path))..headers.addAll(headers);
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    return _read<T>(request);
  }

  /// Sends a form with files.
  Future<T> form<T>(String path, {Map<String, String> fields = const {}, List<http.MultipartFile> files = const []}) {
    final request = http.MultipartRequest('POST', url(path))
      ..headers.addAll(headers)
      ..fields.addAll(fields)
      ..files.addAll(files);
    return _read<T>(request, timeout: const Duration(minutes: 5));
  }

  Uri url(String path) => Config.requestBase.resolve('api$path');

  Map<String, String> get headers => {
        // Asked for by the API on writes that come with a cookie.
        'X-Requested-With': 'fetch',
        if (!kIsWeb) 'User-Agent': deviceName,
        if (tokens.token case final token?) 'Authorization': 'Bearer $token',
      };

  Future<T> _read<T>(http.BaseRequest request, {Duration timeout = _timeout}) async {
    final http.Response res;
    try {
      res = await http.Response.fromStream(await _http.send(request).timeout(timeout));
    } on Exception {
      throw ApiError(0, 'No connection. Check your internet and try again.');
    }
    await _keepSession(res);
    Object? data;
    try {
      data = res.body.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
    } on FormatException {
      // Not JSON: an error page. The status says enough.
    }
    if (res.statusCode < 200 || res.statusCode >= 300) throw ApiError.from(res.statusCode, data);
    return data as T;
  }

  /// Signing in, and trusting a device, answer with a new session in a cookie. An app keeps it itself.
  Future<void> _keepSession(http.Response res) async {
    if (kIsWeb) return;
    final token = _session.firstMatch(res.headers['set-cookie'] ?? '')?.group(1);
    if (token != null) await tokens.save(token);
  }

  static final _session = RegExp(r'(?:^|[,\s])rt_session=(eyJ[^;,\s]+)');
}

/// "?a=1&b=2", leaving out what isn't set.
String qs(Json params) {
  final set = {
    for (final MapEntry(:key, :value) in params.entries)
      if (value != null && value != '') key: '$value',
  };
  return set.isEmpty ? '' : '?${Uri(queryParameters: set).query}';
}
