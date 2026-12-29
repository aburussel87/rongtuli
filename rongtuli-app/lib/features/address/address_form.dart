import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';
import 'place_map.dart';
import 'place_search.dart';

/// Asks for one address: chosen from the lists, searched for, or pressed on the map. `note`: who gets to see it.
Future<Place?> askAddress(BuildContext context, {required String title, required String note, Place? place}) => showModal<Place>(
      context,
      title: title,
      wide: true,
      builder: (context) => Consumer(
        builder: (context, ref, _) => Loaded(
          ref.watch(placesProvider),
          loader: const Skeleton(Shape.form),
          retry: () => ref.invalidate(placesProvider),
          builder: (Places places) => _AddressForm(places, note: note, start: place),
        ),
      ),
    );

class _AddressForm extends ConsumerStatefulWidget {
  const _AddressForm(this.places, {required this.note, this.start});
  final Places places;
  final String note;
  final Place? start;

  @override
  ConsumerState<_AddressForm> createState() => _AddressFormState();
}

class _AddressFormState extends ConsumerState<_AddressForm> with Acting {
  late final _d = AddressDraft(widget.places.divisions, widget.start);
  late final _house = input(widget.start?.house ?? ''), _line1 = input(widget.start?.line1 ?? '');
  late final _line2 = input(widget.start?.line2 ?? ''), _postcode = input(widget.start?.postcode ?? '');
  late MapView _view = _d.pin == null ? countryView : (at: _d.pin!, zoom: 16);
  bool _looking = false;
  int _turn = 0;

  /// What the map filled in. Anything typed by hand stays.
  final _filled = <TextEditingController, String>{};

  void _choose(String division, {String? district, String? area, Point? at, required double zoom}) => setState(() {
        _turn++;
        _looking = false;
        if (!_d.choose(division: division, district: district, area: area, at: at) && at != null) _view = (at: at, zoom: zoom);
      });

  Future<void> _place(Point pin) async {
    final turn = ++_turn;
    double short(double n) => double.parse(n.toStringAsFixed(6));
    setState(() {
      _d.pin = (lat: short(pin.lat), lng: short(pin.lng));
      _looking = true;
    });
    try {
      final at = await ref.read(apiProvider).get<Json>('/places/at?lat=${_d.pin!.lat}&lng=${_d.pin!.lng}');
      if (!mounted || turn != _turn) return;
      _d
        ..division = at['division'] as String
        ..district = at['district'] as String
        ..area = at['area'] as String;
      for (final (box, key) in [(_house, 'house'), (_line1, 'line1'), (_postcode, 'postcode')]) {
        final known = at[key] as String? ?? '';
        if (box.text.isEmpty || box.text == _filled[box]) box.text = known;
        _filled[box] = known;
      }
    } catch (e) {
      if (mounted && turn == _turn) ref.read(toastsProvider.notifier).bad(e);
    }
    if (mounted && turn == _turn) setState(() => _looking = false);
  }

  void _find(Found found) {
    if (found.area case final a?) return _choose(a.division, district: a.district, area: a.area, at: found.at, zoom: 14);
    setState(() => _view = (at: found.at, zoom: 17));
    _place(found.at);
  }

  void _save() {
    if (wrong([_d.missing(line1: _line1.text, postcode: _postcode.text)])) return;
    Navigator.of(context).pop(_d.placeOf(house: _house.text, line1: _line1.text, line2: _line2.text, postcode: _postcode.text));
  }

  @override
  Widget build(BuildContext context) {
    final (c, d, city) = (context.c, _d, _d.city);
    final wide = context.isWide;
    Widget box(String label, TextEditingController text, int most, String hint, {bool digits = false}) => Field(
          label: label,
          child: TextBox(controller: text, maxLength: most, hint: hint, capitals: TextCapitalization.words, keyboard: digits ? TextInputType.number : null, format: digits ? [FilteringTextInputFormatter.digitsOnly] : null),
        );
    Widget pair(Widget long, Widget short, {bool shortFirst = false}) {
      if (!wide) return Stacked(gap: 12, shortFirst ? [short, long] : [long, short]);
      final (a, b) = (Expanded(child: long), SizedBox(width: 144, child: short));
      return Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: shortFirst ? [b, a] : [a, b]);
    }

    return Stacked([
      Text(widget.note, style: context.text(14, colour: c.muted)),
      Grid(columns: wide ? 3 : 1, gap: 12, children: [
        _Choice('Division', d.division, [for (final x in d.divisions) x.name], (v) {
          _choose(v, at: d.divisions.firstWhere((x) => x.name == v).districts.first.at, zoom: 8);
        }),
        _Choice(d.division == 'Dhaka' ? 'City or district' : 'District', d.district, [for (final x in d.districts) x.name], (v) {
          _choose(d.division!, district: v, at: d.districts.firstWhere((x) => x.name == v).at, zoom: v.startsWith('Dhaka ') ? 12 : 10);
        }),
        _Choice(city ? 'Area' : 'Upazila', d.area, [for (final x in d.chosen?.areas ?? const <Area>[]) x.name], (v) {
          _choose(d.division!, district: d.district, area: v, at: d.chosen!.areas.firstWhere((x) => x.name == v).at, zoom: 14);
        }),
      ]),
      Stacked(gap: 8, [
        PlaceSearch(onFound: _find, child: PlaceMap(tiles: widget.places.tiles, view: _view, pin: d.pin, onPin: _place)),
        Row(spacing: 12, children: [
          Expanded(
            child: Text(
              _looking ? 'Finding the address…' : (d.pin != null ? 'Check that the address below is right. You can drag the pin.' : 'Optional: press the map to put a pin exactly where it is.'),
              style: context.text(12, colour: c.muted),
            ),
          ),
          if (d.pin != null && !_looking) TextLink('Remove pin', size: 12, onTap: () => setState(() => d.pin = null)),
        ]),
      ]),
      if (city)
        pair(box('Road, block or sector', _line1, 90, 'Road 3, Block C'), box('House no. (optional)', _house, 30, '12/A'), shortFirst: true)
      else
        box('Address line 1', _line1, 90, 'House, road, village'),
      pair(
        box(city ? 'Flat, floor or landmark (optional)' : 'Address line 2 (optional)', _line2, 60, city ? 'Flat 4B' : 'Union, post office or landmark'),
        box('Postcode (optional)', _postcode, 4, '1216', digits: true),
      ),
      Button('Save address', wide: true, onTap: _save),
    ]);
  }
}

class _Choice extends StatelessWidget {
  const _Choice(this.label, this.value, this.options, this.onChanged);
  final String label;
  final String? value;
  final List<String> options;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => Field(
        label: label,
        child: IgnorePointer(
          ignoring: options.isEmpty,
          child: Opacity(
            opacity: options.isEmpty ? 0.5 : 1,
            child: Select<String?>(label: label, value: value, options: {if (value == null) null: 'Choose', for (final o in options) o: o}, onChanged: (v) => v == null ? null : onChanged(v)),
          ),
        ),
      );
}
