import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/core/api/api.dart';
import 'package:tulio/core/api/api_error.dart';
import 'package:tulio/core/format.dart';
import 'package:tulio/core/money.dart';
import 'package:tulio/core/push/push_taps.dart';
import 'package:tulio/core/theme/colour.dart';
import 'package:tulio/core/theme/look.dart';
import 'package:tulio/features/auth/sign_in_page.dart';
import 'package:tulio/layout/nav_links.dart';

void main() {
  test('money is kept in paisa', () {
    expect(money(3400000), '৳34,000');
    expect(toPaisa('1200'), 120000);
    expect(toPaisa('12.5'), 1250);
    expect(toPaisa('abc'), isNull);
  });

  test('names and numbers', () {
    expect(shortName('Mira Okafor'), 'Mira O.');
    expect(initials('Mira Okafor'), 'MO');
    expect(grouped(1234567), '1,234,567');
  });

  test('query strings leave out what is not set', () {
    expect(qs({'a': 1, 'b': null, 'c': ''}), '?a=1');
    expect(qs({}), '');
    expect(qs({'q': 'রং তুলি'}), startsWith('?q=%'));
  });

  test('after signing in, only pages inside Tulio open', () {
    expect(safeNext('/art/x'), '/art/x');
    for (final bad in [null, '', 'https://evil.example', '//evil.example', r'/\evil.example']) {
      expect(safeNext(bad), '/');
    }
  });

  test('a tapped notification opens a page, whatever the address', () {
    expect(pagePathOf('https://tulio.bd/messages/abc?x=1'), '/messages/abc?x=1');
    expect(pagePathOf('https://tulio.bd//evil.example'), isNull);
    expect(pagePathOf(null), isNull);
    expect(pagePathOf('nonsense'), isNull);
  });

  test('emails are half hidden', () {
    expect(maskEmail('sample@example.com'), 'sa•••@example.com');
    expect(maskEmail('ab@example.com'), 'ab@example.com');
  });

  test('sections and top pages', () {
    expect(sectionOf('/orders/12')?.path, '/orders');
    expect(sectionOf('/art/x'), isNull);
    expect(isTop('/explore?q=sea'), isTrue);
    expect(isTop('/art/x'), isFalse);
  });

  test('what the server says no with', () {
    expect(ApiError.from(400, {'message': ['a', 'b']}).message, 'a. b');
    expect(ApiError.from(500, null).message, contains('went wrong'));
  });

  group('look', () {
    test('survives being saved, and broken storage gives the standard one', () {
      final look = Look.standard().copyWith(mode: LookMode.custom, baseDark: true, font: LookFont.outfit, palette: palettes['Ocean']);
      final back = Look.parse(look.encode());
      expect((back.mode, back.baseDark, back.font), (LookMode.custom, true, LookFont.outfit));
      expect(back.palette.paints, look.palette.paints);
      expect(Look.parse('{{').mode, LookMode.light);
      expect(Look.parse('{"main":"red"}').palette.main, palettes['Tulio']!.main);
    });

    test('white text stays readable on any colour', () {
      for (final hex in ['#ffffff', '#ffff00', '#00ff88']) {
        expect(1.05 / (readable(fromHex(hex)).computeLuminance() + 0.05), greaterThanOrEqualTo(4.5));
      }
    });
  });
}
