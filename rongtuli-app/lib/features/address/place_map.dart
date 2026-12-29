import 'dart:async';

import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' show LatLng;
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

typedef MapView = ({Point at, double zoom});

/// Until an area is chosen.
const dhakaView = (at: (lat: 23.78, lng: 90.39), zoom: 12.0);

/// OpenStreetMap, free and without a key. The pin stays in the middle and the map moves under it. `view`: where
/// it goes when that changes. `onView`: where it is now, or null while it moves.
class PlaceMap extends StatefulWidget {
  const PlaceMap({super.key, required this.tiles, required this.view, required this.onView, required this.height});
  final String tiles;
  final MapView view;
  final ValueChanged<MapView?> onView;
  final double height;

  @override
  State<PlaceMap> createState() => _PlaceMapState();
}

class _PlaceMapState extends State<PlaceMap> {
  final _map = MapController();
  bool _moving = false;
  Timer? _rest;

  static LatLng _at(Point p) => LatLng(p.lat, p.lng);

  @override
  void didUpdateWidget(PlaceMap old) {
    super.didUpdateWidget(old);
    if (widget.view != old.view) {
      // After this frame: moving tells the dialog around it.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _go(_at(widget.view.at), widget.view.zoom);
      });
    }
  }

  @override
  void dispose() {
    _rest?.cancel();
    _map.dispose();
    super.dispose();
  }

  void _go(LatLng at, double zoom) {
    _map.move(at, zoom);
    _moved();
  }

  /// It has settled when nothing moved for a moment, also after a throw.
  void _moved() {
    _rest?.cancel();
    _rest = Timer(const Duration(milliseconds: 180), () {
      if (!mounted) return;
      setState(() => _moving = false);
      final camera = _map.camera;
      widget.onView((at: (lat: camera.center.latitude, lng: camera.center.longitude), zoom: camera.zoom));
    });
    if (_moving) return;
    setState(() => _moving = true);
    widget.onView(null);
  }

  void _zoom(double by) => _go(_map.camera.center, (_map.camera.zoom + by).clamp(6, 19));

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Semantics(
      label: 'Map',
      container: true,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: SizedBox(
          height: widget.height,
          child: Stack(children: [
            FlutterMap(
              mapController: _map,
              options: MapOptions(
                initialCenter: _at(widget.view.at),
                initialZoom: widget.view.zoom,
                minZoom: 6,
                maxZoom: 19,
                backgroundColor: c.surface2,
                cameraConstraint: CameraConstraint.containCenter(bounds: LatLngBounds(const LatLng(19.5, 86.5), const LatLng(27.7, 94))),
                interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
                onMapReady: _moved,
                onPositionChanged: (_, byHand) => byHand ? _moved() : null,
                // Pressing a spot brings it under the pin.
                onTap: (_, at) => _go(at, _map.camera.zoom),
              ),
              children: [TileLayer(urlTemplate: widget.tiles, userAgentPackageName: 'bd.tulio.app', maxZoom: 19)],
            ),
            // The pin's tip marks the middle. While the map moves it is lifted, over its shadow.
            Positioned.fill(
              child: IgnorePointer(
                child: Stack(alignment: Alignment.center, children: [
                  Container(width: 14, height: 6, decoration: const BoxDecoration(color: Color(0x59000000), borderRadius: BorderRadius.all(Radius.elliptical(7, 3)))),
                  Transform.translate(
                    offset: const Offset(0, -24),
                    child: AnimatedSlide(
                      offset: Offset(0, _moving ? -0.18 : 0),
                      duration: const Duration(milliseconds: 150),
                      child: Semantics(label: 'Your pin', image: true, child: CustomPaint(size: const Size(40, 49.4), painter: _Pin(c.main))),
                    ),
                  ),
                ]),
              ),
            ),
            Positioned(
              left: 10,
              top: 10,
              child: Container(
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(4), border: Border.all(color: const Color(0x33000000), width: 2)),
                child: Column(children: [
                  _ZoomButton('+', 'Zoom in', () => _zoom(1)),
                  Container(width: 30, height: 1, color: const Color(0xFFCCCCCC)),
                  _ZoomButton('−', 'Zoom out', () => _zoom(-1)),
                ]),
              ),
            ),
            Positioned(
              right: 0,
              bottom: 0,
              child: Tap(
                label: '© OpenStreetMap contributors',
                radius: 0,
                onTap: () => openOutside('https://www.openstreetmap.org/copyright'),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                  color: Colors.white.withValues(alpha: 0.8),
                  child: Text('© OpenStreetMap contributors', style: context.text(10, colour: const Color(0xFF333333))),
                ),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class _ZoomButton extends StatelessWidget {
  const _ZoomButton(this.sign, this.label, this.onTap);
  final String sign, label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tap(
        label: label,
        radius: 0,
        onTap: onTap,
        child: ExcludeSemantics(child: SizedBox.square(dimension: 30, child: Center(child: Text(sign, style: context.text(20, weight: 700, colour: Colors.black).copyWith(height: 1))))),
      );
}

/// The website's pin.
class _Pin extends CustomPainter {
  const _Pin(this.colour);
  final Color colour;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 34);
    final shape = Path()
      ..moveTo(17, 41)
      ..cubicTo(17, 41, 32, 25.6, 32, 16)
      ..arcToPoint(const Offset(2, 16), radius: const Radius.circular(15), clockwise: false)
      ..cubicTo(2, 25.6, 17, 41, 17, 41)
      ..close();
    canvas
      ..drawShadow(shape, Colors.black, 3, true)
      ..drawPath(shape, Paint()..color = colour)
      ..drawPath(
          shape,
          Paint()
            ..color = Colors.white
            ..style = PaintingStyle.stroke
            ..strokeWidth = 2)
      ..drawCircle(const Offset(17, 16), 5.5, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(_Pin old) => old.colour != colour;
}

/// Opens the pin in the maps app, for whoever has to deliver.
class MapLink extends StatelessWidget {
  const MapLink(this.pin, {super.key});
  final Point pin;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
          Ico(TIcons.mapPin, size: 15, colour: context.c.primaryText),
          TextLink('Open the pin in Maps', onTap: () => openOutside('https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lng}')),
        ]),
      );
}
