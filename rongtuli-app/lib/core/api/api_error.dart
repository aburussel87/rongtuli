/// The API said no. `message` is written for people.
class ApiError implements Exception {
  ApiError(this.status, this.message);

  factory ApiError.from(int status, Object? body) {
    final message = body is Map ? body['message'] : null;
    if (message is List) return ApiError(status, message.join('. '));
    if (message is String) return ApiError(status, message);
    if (status == 429) return ApiError(status, 'Too many tries. Wait a minute and try again.');
    return ApiError(status, 'Something went wrong. Please try again.');
  }

  /// 0: the request never got through.
  final int status;
  final String message;

  @override
  String toString() => message;
}
