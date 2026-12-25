import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/core/pricing.dart';
import 'package:tulio/features/legal/policies.dart';
import 'package:tulio/features/legal/policy.dart';

void main() {
  final free = Pricing.fromJson({'isFree': true, 'freeFrom': '2026-12-01T00:00:00Z', 'freeUntil': '2027-02-25T00:00:00Z', 'regular': {'monthlyCents': 30000, 'creditsPerApplication': 2}, 'graceDays': 0});
  final paid = Pricing.fromJson({'monthlyCents': 30000, 'creditsPerApplication': 2, 'graceDays': 1});
  List<Block> blocks(Policy p, Pricing prices) => p.priced?.call(prices) ?? p.body;
  Iterable<String> texts(Policy p, Pricing prices) => blocks(p, prices).expand((b) => switch (b) {
        Words(:final text) || Heading(:final text) => [text],
        Points(:final items) => items,
        Rows(:final rows) => rows.expand((r) => r.whereType<String>()),
      });

  test('links between policies lead somewhere', () {
    final links = RegExp(r'\]\(/legal/([a-z]+)(?:#([a-z-]+))?\)');
    for (final page in policies.values) {
      for (final link in texts(page, paid).expand(links.allMatches)) {
        expect(policies, contains(link[1]));
      }
    }
    for (final (slug, anchor) in [('protect', 'off-platform'), ('selling', 'promoted')]) {
      expect(blocks(policies[slug]!, paid).whereType<Heading>().map((h) => h.anchor), contains(anchor));
    }
  });

  test('the selling rules follow the prices', () {
    final (now, later) = (texts(policies['selling']!, free).join('\n'), texts(policies['selling']!, paid).join('\n'));
    expect(now, contains('Applying is free right now. Normally it uses 2 credits, bought in packs.'));
    expect(now, contains('If a payment is missed you go back to the free plan'));
    expect(later, contains('Applying uses 2 credits, bought in packs.'));
    expect(later, contains('If a payment is missed you have 1 more day. After that you go back'));
    expect(later, isNot(contains('is free until')));
  });

  test('every table row has a cell for each column', () {
    for (final page in policies.values) {
      for (final table in blocks(page, paid).whereType<Rows>()) {
        expect(table.rows.every((r) => r.length == table.head.length), isTrue);
      }
    }
  });
}
