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

  static const _timeout = Duration(seconds: 30), _long = Duration(minutes: 5);

  Future<T> get<T>(String path) => send<T>('GET', path);
  Future<T> post<T>(String path, [Object? body, Map<String, String> headers = const {}]) => send<T>('POST', path, body ?? const <String, Object?>{}, headers);
  Future<T> patch<T>(String path, Object body) => send<T>('PATCH', path, body);
  Future<T> put<T>(String path, Object body) => send<T>('PUT', path, body);
  Future<T> delete<T>(String path) => send<T>('DELETE', path);

  Future<T> send<T>(String method, String path, [Object? body, Map<String, String> extra = const {}]) async {
    final request = http.Request(method, url(path))..headers.addAll({...headers, ...extra});
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    return _read<T>(request);
  }

  /// Sends a form with files. `onProgress` hears how much has gone up, 0 to 1.
  Future<T> form<T>(String path, {Map<String, String> fields = const {}, List<http.MultipartFile> files = const [], void Function(double)? onProgress}) async => _answer<T>(await _send(_form(path, fields, files, onProgress), _long));

  /// The same, for an answer that is a picture.
  Future<Uint8List> formBytes(String path, {Map<String, String> fields = const {}, List<http.MultipartFile> files = const []}) async {
    final res = await _send(_form(path, fields, files, null), _long);
    if (res.statusCode < 200 || res.statusCode >= 300) _answer<Object?>(res);
    return res.bodyBytes;
  }

  _Form _form(String path, Map<String, String> fields, List<http.MultipartFile> files, void Function(double)? onProgress) => _Form(url(path), onProgress)
    ..headers.addAll(headers)
    ..fields.addAll(fields)
    ..files.addAll(files);

  /// A private file, such as a photo in a chat.
  Future<Uint8List> bytes(String path) async => (await file(path)).bytes;

  /// Sends JSON and gets a file back.
  Future<Uint8List> postBytes(String path, Object body) async {
    final request = http.Request('POST', url(path))..headers.addAll({...headers, 'Content-Type': 'application/json'});
    final res = await _send(request..body = jsonEncode(body), _long);
    if (res.statusCode < 200 || res.statusCode >= 300) _answer<Object?>(res);
    return res.bodyBytes;
  }

  /// The same as [bytes], with the name the server gives it.
  Future<({Uint8List bytes, String? name})> file(String path) async {
    final res = await _send(http.Request('GET', url(path))..headers.addAll(headers), _long);
    if (res.statusCode != 200) _answer<Object?>(res);
    return (bytes: res.bodyBytes, name: fileNameIn(res.headers['content-disposition']));
  }

  Uri url(String path) => Config.requestBase.resolve('api$path');

  Map<String, String> get headers => {
        // Asked for by the API on writes that come with a cookie.
        'X-Requested-With': 'fetch',
        if (!kIsWeb) 'User-Agent': deviceName,
        if (tokens.token case final token?) 'Authorization': 'Bearer $token',
      };

  Future<T> _read<T>(http.BaseRequest request) async => _answer<T>(await _send(request, _timeout));

  Future<http.Response> _send(http.BaseRequest request, Duration timeout) async {
    final http.Response res;
    try {
      res = await http.Response.fromStream(await _http.send(request).timeout(timeout));
    } on Exception {
      throw ApiError(0, 'No connection. Check your internet and try again.');
    }
    await _keepSession(res);
    return res;
  }

  static T _answer<T>(http.Response res) {
    Object? data;
    try {
      data = res.bodyBytes.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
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

class _Form extends http.MultipartRequest {
  _Form(Uri url, this.onProgress) : super('POST', url);
  final void Function(double)? onProgress;

  @override
  http.ByteStream finalize() {
    final body = super.finalize();
    final report = onProgress;
    if (report == null) return body;
    var sent = 0;
    return http.ByteStream(body.map((chunk) {
      sent += chunk.length;
      report(sent / contentLength);
      return chunk;
    }));
  }
}

/// The name in "attachment; filename*=UTF-8''My%20file.pdf" or "attachment; filename="My file.pdf"".
String? fileNameIn(String? disposition) {
  final encoded = RegExp(r"filename\*=UTF-8''([^;]+)").firstMatch(disposition ?? '')?[1];
  return encoded != null ? Uri.decodeComponent(encoded) : RegExp('filename="([^"]+)"').firstMatch(disposition ?? '')?[1];
}

/// "?a=1&b=2", leaving out what isn't set.
String qs(Json params) {
  final set = {
    for (final MapEntry(:key, :value) in params.entries)
      if (value != null && value != '') key: '$value',
  };
  return set.isEmpty ? '' : '?${Uri(queryParameters: set).query}';
}
