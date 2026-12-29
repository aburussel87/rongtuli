import 'dart:async';
import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api_error.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';
import 'my_location.dart';
import 'place_map.dart';
import 'place_search.dart';

/// The map on its own, in a dialog that gives back the pin: it moves under the pin, as in food and ride apps.
class MapPicker extends ConsumerStatefulWidget {
  const MapPicker({super.key, required this.tiles, required this.start});
  final String tiles;
  final MapView start;

  @override
  ConsumerState<MapPicker> createState() => _MapPickerState();
}

class _MapPickerState extends ConsumerState<MapPicker> {
  /// From further away nobody can point at a house.
  static const _close = 14;

  late MapView _view = widget.start;
  MapView? _now;
  Timer? _wait;
  bool _locating = false, _bad = false;
  String? _name;

  bool get _near => (_now?.zoom ?? 0) >= _close;

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  void _moved(MapView? to) {
    _wait?.cancel();
    setState(() {
      _now = to;
      _name = null;
      _bad = false;
    });
    if (to != null && _near) _wait = Timer(const Duration(milliseconds: 700), () => _look(to));
  }

  /// What is under the pin, once the map has settled.
  Future<void> _look(MapView at) async {
    String name;
    var bad = false;
    try {
      final j = await ref.read(apiProvider).get<Json>('/places/at?lat=${at.at.lat}&lng=${at.at.lng}');
      final area = Place(division: j['division'] as String, district: j['district'] as String, area: j['area'] as String, line1: '').areaText;
      name = [?j['house'] as String?, ?j['line1'] as String?, area].join(', ');
    } catch (e) {
      bad = e is ApiError && e.status == 400;
      name = bad ? '$e' : 'The address wasn’t found. You can still confirm the pin.';
    }
    if (mounted && _now == at) {
      setState(() {
        _name = name;
        _bad = bad;
      });
    }
  }

  Future<void> _locate() async {
    setState(() => _locating = true);
    try {
      final at = await myLocation();
      if (mounted) setState(() => _view = (at: at, zoom: 18));
    } catch (e) {
      if (mounted) ref.read(toastsProvider.notifier).bad(e is FormatException ? e.message : 'Your location wasn’t found. Move the map to the address.');
    }
    if (mounted) setState(() => _locating = false);
  }

  @override
  Widget build(BuildContext context) {
    final (c, media) = (context.c, MediaQuery.of(context));
    // As tall as the screen allows next to the search, the address found and the button.
    final height = math.max(224.0, (media.size.height - media.viewInsets.bottom) * 0.92 - (context.isWide ? 300 : 306) - (context.isWide ? 0 : media.padding.bottom));
    return Stacked(gap: 12, [
      Text('Move the map so the pin sits on the door.', style: context.text(14, colour: c.muted)),
      PlaceSearch(
        onFound: (f) => setState(() => _view = (at: f.at, zoom: f.area == null ? 18 : 15)),
        child: Stack(children: [
          PlaceMap(tiles: widget.tiles, view: _view, onView: _moved, height: height),
          Positioned(
            left: 12,
            bottom: 24,
            child: Button(_locating ? 'Finding you…' : 'Use my current location', small: true, kind: Btn.soft, icon: Ico(TIcons.crosshair, size: 16, colour: c.main), onTap: _locating ? null : _locate),
          ),
        ]),
      ),
      ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 40),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
          Ico(TIcons.mapPin, size: 18, colour: c.main),
          Expanded(
            child: Semantics(
              liveRegion: true,
              child: Text(
                _now == null ? 'Moving…' : (!_near ? 'Go closer, until you see the street.' : (_name ?? 'Finding the address…')),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: context.text(14, colour: _bad ? c.badText : c.ink2),
              ),
            ),
          ),
        ]),
      ),
      Button('Confirm this location', wide: true, onTap: _near && !_bad ? () => Navigator.of(context).pop(_now!.at) : null),
    ]);
  }
}
