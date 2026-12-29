import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/core/files.dart';
import 'package:tulio/core/session.dart';
import 'package:tulio/core/site_settings.dart';
import 'package:tulio/features/address/data.dart';
import 'package:tulio/features/artworks/picture_look.dart';
import 'package:tulio/features/profile/placement.dart';
import 'package:tulio/features/upload/draft.dart';
import 'package:tulio/features/upload/preview/as_visitors_see.dart';
import 'package:tulio/widgets/painted/scenes.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  ArtworkDraft ready() => ArtworkDraft()
    ..title.text = ' Dusk '
    ..medium.text = 'Oil'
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
      expect(() => (ready()..sellsDigital = true).check(publish: true), problem('original file'));
      expect(() => (ready()..look = PictureLook.usual.copyWith(size: 0)).check(publish: false), problem('600'));
    });

    test('digital work needs its locked original, and shows only a small copy', () {
      final d = ready()..byHand = false;
      expect((d.locked, d.side), (true, 1200));
      expect(() => d.check(publish: true), problem('original file'));
      expect(() => d.check(publish: false), returnsNormally);
      expect(() => (d..artworkFile = (name: 'full.png', bytes: Uint8List(1))).check(publish: true), returnsNormally);
      expect((ready().locked, ready().side), (false, 2000));
      // Public since before originals were locked: it stays as it was.
      expect(() => (ready()..byHand = false..published = true).check(publish: true), returnsNormally);
    });

    test('can be looked at as visitors will see it, also when it is half filled in', () {
      final me = Me.fromJson({'id': 'm', 'username': 'ana', 'displayName': 'Ana', 'email': 'a@b.c'});
      final empty = asVisitorsSee(ArtworkDraft(), me: me);
      expect((empty.art.title, empty.art.listings.length, empty.missing.length), ('Your title', 0, 0));
      final d = ready()
        ..byHand = false
        ..sellsDigital = true
        ..sellsPrints = true
        ..digitalPrice.text = '2500';
      final (:art, :missing) = asVisitorsSee(d, me: me);
      expect((art.title, art.isOwner, art.original?.isMine), ('Dusk', false, false));
      expect([for (final l in art.listings) (l.type, l.priceCents)], [('DIGITAL', 250000)]);
      expect(missing.single, contains('Giclée print, A3'));
    });

    test('has a main picture and four supporting ones', () {
      PickedFile picture(int n) => (name: '$n.png', bytes: Uint8List(n));
      final d = ready()..files = [for (var n = 1; n <= 4; n++) picture(n)];
      expect(d.room, 1);
      final third = d.files[2];
      d.makeMain(third);
      expect([for (final f in d.files) f.name], ['3.png', '1.png', '2.png', '4.png']);
      expect((d..files = [for (var n = 1; n <= 8; n++) picture(n)]).room, 0);
    });

    test('ships from an address', () {
      final divisions = [
        Division.fromJson({
          'division': 'Dhaka',
          'districts': [
            {'name': 'Dhaka North', 'city': true, 'lat': 23.81, 'lng': 90.39, 'areas': [for (final (i, name) in ['Mirpur', 'Kafrul', 'Pallabi', 'Rupnagar'].indexed) {'name': name, 'lat': 23.804 + i / 100, 'lng': 90.365}]},
            {'name': 'Dhaka (outside the city)', 'city': false, 'lat': 23.7, 'lng': 90.4, 'areas': [{'name': 'Savar', 'lat': 23.858, 'lng': 90.267}]},
          ],
        }),
      ];
      final a = AddressDraft(divisions, null);
      expect(a.missing(line1: '', postcode: ''), 'Choose a division');
      a.choose(division: 'Dhaka', district: 'Dhaka North', area: 'Mirpur');
      expect(a.missing(line1: 'Road 3', postcode: '12'), 'A postcode has 4 digits');
      a.pin = (lat: 23.805, lng: 90.366);
      expect(a.choose(division: 'Dhaka', district: 'Dhaka North', area: 'Mirpur', at: (lat: 23.804, lng: 90.365)), isTrue);
      final place = a.placeOf(house: '12', line1: ' Road 3 ', line2: '', postcode: '1216');
      expect(place.lines, ['House 12, Road 3', 'Mirpur, Dhaka North 1216']);
      expect((ready()..shipsFromPlace = place).toJson()['shipsFromPlace'], {'division': 'Dhaka', 'district': 'Dhaka North', 'area': 'Mirpur', 'house': '12', 'line1': 'Road 3', 'postcode': '1216', 'lat': 23.805, 'lng': 90.366});
      // A pin in Mirpur is not in Savar, and there are no house numbers there.
      expect(a.choose(division: 'Dhaka', district: 'Dhaka (outside the city)', area: 'Savar', at: (lat: 23.858, lng: 90.267)), isFalse);
      expect(a.pin, isNull);
      expect(a.placeOf(house: '12', line1: 'Road 3', line2: '', postcode: '').lines, ['Road 3', 'Savar, Dhaka']);
      // Text from an older version stays until an address is chosen.
      expect((ready()..shipsFrom = 'Oslo').toJson()['shipsFrom'], 'Oslo');
    });

    test('says how it was made', () {
      Object answers(ArtworkDraft d) => (d.toJson()['madeHow'], d.toJson()['aiGenerated'], d.toJson()['humanMadeConfirmed'], d.checkBy(ArtworkCheck.ai));
      expect(answers(ready()), ('BY_HAND', false, true, ArtworkCheck.ai));
      expect(answers(ready()..byHand = false), ('DIGITAL_BY_ME', false, true, ArtworkCheck.ai));
      expect(answers(ready()..byHand = false..ai = true), ('DIGITAL_BY_ME', true, null, ArtworkCheck.auto));
      expect(answers(ready()..ai = true), ('BY_HAND', false, true, ArtworkCheck.ai));
      // Approved work is checked again only when it gets new pictures.
      expect((ready()..checked = true).checkBy(ArtworkCheck.staff), ArtworkCheck.staff);
      expect((ready()..checked = true..files = const []).checkBy(ArtworkCheck.staff), ArtworkCheck.auto);
      // Turned down before: our team looks, also when uploads are public at once.
      expect((ready()..reviewNote = 'No').checkBy(ArtworkCheck.auto), ArtworkCheck.staff);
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

  test('every stroke of the painted answers can be drawn', () {
    for (final stroke in Scene.values.expand((s) => s.strokes)) {
      expect(stroke.dab || stroke.path.computeMetrics().single.length > 10, isTrue);
      if (!stroke.dab) expect((Offset.zero & Scene.size).inflate(1).contains(stroke.path.getBounds().bottomRight), isTrue);
    }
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
