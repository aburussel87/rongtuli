import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';

typedef Point = ({double lat, double lng});

Point? _pointOf(Json j) => j['lat'] == null || j['lng'] == null ? null : (lat: (j['lat'] as num).toDouble(), lng: (j['lng'] as num).toDouble());

String? _some(String text) => text.trim().isEmpty ? null : text.trim();

/// A full address in Bangladesh, as the API keeps it.
class Place {
  const Place({required this.division, required this.district, required this.area, this.house, required this.line1, this.line2, this.postcode, this.pin});

  Place.fromJson(Json j)
      : division = j['division'] as String,
        district = j['district'] as String,
        area = j['area'] as String,
        house = j['house'] as String?,
        line1 = j['line1'] as String,
        line2 = j['line2'] as String?,
        postcode = j['postcode'] as String?,
        pin = _pointOf(j);

  final String division, district, area, line1;

  /// `house`: only in Dhaka city.
  final String? house, line2, postcode;
  final Point? pin;

  Json toJson() => {'division': division, 'district': district, 'area': area, 'house': ?house, 'line1': line1, 'line2': ?line2, 'postcode': ?postcode, 'lat': ?pin?.lat, 'lng': ?pin?.lng};

  /// "Mirpur, Dhaka North".
  String get areaText => '$area, ${district.split(' (').first}';

  List<String> get lines => [
        [if (house case final h?) RegExp(r'^\d').hasMatch(h) ? 'House $h' : h, line1, ?line2].join(', '),
        [areaText, ?postcode].join(' '),
      ];

  static Place? maybeOf(Object? j) => maybe(j, Place.fromJson);
}

typedef Area = ({String name, Point at});

class District {
  District.fromJson(Json j)
      : name = j['name'] as String,
        city = j['city'] as bool,
        at = _pointOf(j)!,
        areas = listOf(j['areas'], (a) => (name: a['name'] as String, at: _pointOf(a)!));
  final String name;

  /// Dhaka North and Dhaka South: these have areas and house numbers.
  final bool city;
  final Point at;
  final List<Area> areas;
}

class Division {
  Division.fromJson(Json j)
      : name = j['division'] as String,
        districts = listOf(j['districts'], District.fromJson);
  final String name;
  final List<District> districts;
}

/// Every division, district and area, and where the map's pictures come from. It hardly ever changes.
typedef Places = ({List<Division> divisions, String tiles});
final placesProvider = FutureProvider<Places>((ref) async {
  final j = await ref.watch(apiProvider).get<Json>('/places');
  return (divisions: listOf(j['divisions'], Division.fromJson), tiles: j['tiles'] as String);
});

/// The addresses this member used last, to start with.
typedef MyPlaces = ({Place? from, ({String name, Place place})? to});
Future<MyPlaces> myPlaces(WidgetRef ref) async {
  final j = await ref.read(apiProvider).get<Json>('/places/mine');
  return (from: Place.maybeOf(j['from']), to: maybe(j['to'], (t) => (name: t['name'] as String, place: Place.fromJson(t['place'] as Json))));
}

/// Something the search found. `area`: a whole area, chosen in the lists and without a pin.
typedef Found = ({String name, String note, Point at, ({String division, String district, String area})? area});

Future<List<Found>> searchPlaces(WidgetRef ref, String q) async => listOf(
      (await ref.read(apiProvider).get<Json>('/places/search?q=${Uri.encodeQueryComponent(q)}'))['results'],
      (j) => (
        name: j['name'] as String,
        note: j['note'] as String,
        at: _pointOf(j)!,
        area: maybe(j['area'], (a) => (division: a['division'] as String, district: a['district'] as String, area: a['area'] as String)),
      ),
    );

/// An address while it is being filled in: the lists, and the pin. The texts are in the form's boxes.
class AddressDraft {
  AddressDraft(this.divisions, Place? start)
      : division = start?.division,
        district = start?.district,
        area = start?.area,
        pin = start?.pin;
  final List<Division> divisions;
  String? division, district, area;
  Point? pin;

  List<District> get districts => divisions.where((d) => d.name == division).firstOrNull?.districts ?? const [];
  District? get chosen => districts.where((d) => d.name == district).firstOrNull;
  bool get city => chosen?.city ?? false;

  /// What is still missing, in the order of the form.
  String? missing({required String line1, required String postcode}) {
    if (division == null) return 'Choose a division';
    if (district == null) return 'Choose a district';
    if (area == null) return city ? 'Choose an area' : 'Choose an upazila';
    if (line1.trim().length < 3) return city ? 'Fill in the road, block or sector' : 'Fill in address line 1';
    if (postcode.trim().isNotEmpty && !RegExp(r'^\d{4}$').hasMatch(postcode.trim())) return 'A postcode has 4 digits';
    return null;
  }

  Place placeOf({required String house, required String line1, required String line2, required String postcode}) =>
      Place(division: division!, district: district!, area: area!, house: city ? _some(house) : null, line1: line1.trim(), line2: _some(line2), postcode: _some(postcode), pin: pin);

  /// Chosen in the lists. A pin somewhere else no longer belongs to it. True: the pin stayed.
  bool choose({required String division, String? district, String? area, Point? at}) {
    this.division = division;
    this.district = district;
    this.area = area;
    final p = pin;
    final stays = p != null && at != null && area != null && _belongs(p, at);
    if (!stays) pin = null;
    return stays;
  }

  /// Whether a pin can be in this area: one of the four closest to it. That fits crowded Dhaka and wide upazilas alike.
  bool _belongs(Point pin, Point area) {
    double far(Point p) => (p.lat - pin.lat) * (p.lat - pin.lat) + (p.lng - pin.lng) * (p.lng - pin.lng);
    return divisions.expand((v) => v.districts).expand((d) => d.areas).where((a) => far(a.at) < far(area)).length < 4;
  }
}
