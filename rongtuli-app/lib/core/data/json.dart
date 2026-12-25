typedef Json = Map<String, dynamic>;

/// Reads a list of objects.
List<T> listOf<T>(Object? list, T Function(Json) parse) => [for (final item in list as List? ?? const []) parse(item as Json)];

T? maybe<T>(Object? value, T Function(Json) parse) => value == null ? null : parse(value as Json);

DateTime? dateOf(Object? iso) => iso == null ? null : DateTime.parse(iso as String).toLocal();
