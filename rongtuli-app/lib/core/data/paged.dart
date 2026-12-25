import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api.dart';
import '../providers.dart';
import 'json.dart';

/// Part of an endless list, and how to go on.
class Paged<T> {
  const Paged({required this.items, required this.page, required this.pages, required this.total, required this.first, this.loadingMore = false, this.failed = false});

  final List<T> items;
  final int page;
  final int pages;
  final int total;

  /// The first answer as it came, for lists that say more than their items.
  final Json first;
  final bool loadingMore;

  /// The next page didn't load.
  final bool failed;

  bool get hasMore => page < pages;

  Paged<T> copyWith({List<T>? items, int? page, int? pages, int? total, bool? loadingMore, bool? failed}) => Paged(
        items: items ?? this.items,
        page: page ?? this.page,
        pages: pages ?? this.pages,
        total: total ?? this.total,
        first: first,
        loadingMore: loadingMore ?? this.loadingMore,
        failed: failed ?? this.failed,
      );
}

/// Loads an endless list page by page. `idOf` keeps an item from showing twice when new ones push it down.
class PagedNotifier<T> extends AsyncNotifier<Paged<T>> {
  PagedNotifier(this.path, this.params, this.parse, this.idOf, {this.topics = const []});

  final String path;
  final Json params;
  final T Function(Json) parse;
  final Object Function(T) idOf;

  /// Loads again when the server says one of these changed.
  final List<String> topics;

  @override
  Future<Paged<T>> build() async {
    final first = await ref.fetch<Json>(_address(1), topics: topics);
    final meta = first['meta'] as Json;
    return Paged(items: listOf(first['data'], parse), page: 1, pages: meta['totalPages'] as int, total: meta['total'] as int, first: first);
  }

  String _address(int page) => '$path${qs({...params, 'page': page})}';

  Future<void> loadMore() async {
    final now = state.value;
    if (now == null || now.loadingMore || !now.hasMore) return;
    state = AsyncData(now.copyWith(loadingMore: true, failed: false));
    try {
      final next = await ref.read(apiProvider).get<Json>(_address(now.page + 1));
      if (!ref.mounted) return;
      final meta = next['meta'] as Json;
      final seen = {for (final item in now.items) idOf(item)};
      state = AsyncData(now.copyWith(
        items: [...now.items, ...listOf(next['data'], parse).where((item) => seen.add(idOf(item)))],
        page: now.page + 1,
        pages: meta['totalPages'] as int,
        loadingMore: false,
      ));
    } catch (_) {
      if (ref.mounted) state = AsyncData(now.copyWith(loadingMore: false, failed: true));
    }
  }

  /// Changes the list without asking the server, as when a comment arrives live.
  void edit(Paged<T> Function(Paged<T>) change) {
    if (state.value case final now?) state = AsyncData(change(now));
  }
}
