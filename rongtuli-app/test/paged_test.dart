import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/core/data/paged.dart';

void main() {
  test('a list keeps its place when changed live', () {
    const list = Paged(items: [1, 2], page: 1, pages: 3, total: 50, first: {});
    final next = list.copyWith(items: [0, ...list.items], total: list.total + 1);
    expect((next.items.length, next.total, next.page, next.hasMore), (3, 51, 1, true));
  });
}
