import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/features/artworks/picture_look.dart';
import 'package:tulio/features/profile/placement.dart';
import 'package:tulio/features/upload/draft.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  ArtworkDraft ready() => ArtworkDraft()
    ..title.text = ' Dusk '
    ..medium.text = 'Oil'
    ..confirmed = true
    ..files = [(name: 'a.png', bytes: Uint8List(1))];
  Matcher problem(String words) => throwsA(isA<FormProblem>().having((e) => e.message, 'message', contains(words)));

  group('an artwork to publish', () {
    test('is complete', () {
      final d = ready()
        ..tags.text = 'dusk, , oil '
        ..size.text = '40 cm'
        ..check(publish: true);
      final json = d.toJson();
      expect(json['title'], 'Dusk');
      expect(json['tags'], ['dusk', 'oil']);
      expect(json['displaySize'], 1600);
      expect(json['listings'], isEmpty);
      expect(json.containsKey('description'), isFalse);
    });

    test('says what is missing', () {
      expect(() => (ready()..files = const []).check(publish: true), problem('image'));
      expect(() => (ready()..files = const []).check(publish: false), returnsNormally);
      expect(() => (ready()..confirmed = false).check(publish: false), problem('confirm'));
      expect(() => (ready()..sellsDigital = true).check(publish: true), problem('artwork file'));
      expect(() => (ready()..look = PictureLook.usual.copyWith(size: 0)).check(publish: false), problem('600'));
    });

    test('has prices in paisa', () {
      final d = ready()
        ..sellsOriginal = true
        ..originalPrice.text = '3400.50'
        ..returnDays.text = '14'
        ..sellsPrints = true;
      expect(d.listings, problem('Giclée print, A3'));
      d.prints.single.price.text = '9';
      expect(d.listings, problem('at least ৳10'));
      d.prints.single.price.text = '450';
      final [original, print] = d.listings();
      expect((original['priceCents'], original['shippingCents'], original['returnDays'], original.containsKey('id')), (340050, 0, 14, false));
      expect((print['priceCents'], print['editionSize']), (45000, 50));
    });
  });

  test('picture settings survive being stored, and presets are recognised', () {
    for (final (i, p) in PictureLook.presets.indexed) {
      expect(PictureLook.fromJson(p.look.toJson()), p.look);
      expect(p.look.preset, i);
    }
    expect(PictureLook.usual.copyWith(quality: 50).preset, isNull);
  });

  group('a photo in its frame', () {
    test('always covers it', () {
      // Twice as wide as high, in a square: it can move sideways by half a frame, not up or down.
      final p = const Placement(x: 9, y: 9).within(200, 100, 1);
      expect((p.x, p.y), (0.5, 0));
      final turned = const Placement(x: 9, y: 9, turns: 1).within(200, 100, 1);
      expect((turned.x, turned.y), (0, 0.5));
      expect(const Placement(zoom: 0.2).within(200, 100, 1).zoom, 1);
      expect(const Placement(zoom: 9).within(200, 100, 1).zoom, 4);
    });

    test('keeps its middle when turned', () {
      final p = const Placement(x: 0.3, y: 0.1).turned();
      expect((p.x, p.y, p.turns), (-0.1, 0.3, 1));
    });
  });
}
