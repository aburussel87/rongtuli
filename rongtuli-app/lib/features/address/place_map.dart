import 'package:flutter/gestures.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' show LatLng;
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

typedef MapView = ({Point at, double zoom});

/// The whole country.
const countryView = (at: (lat: 23.75, lng: 90.35), zoom: 6.0);

/// OpenStreetMap, free and without a key. `view`: where it goes when that changes. Press it, or drag the pin,
/// to place the pin.
class PlaceMap extends StatefulWidget {
  const PlaceMap({super.key, required this.tiles, required this.view, required this.pin, required this.onPin});
  final String tiles;
  final MapView view;
  final Point? pin;
  final ValueChanged<Point> onPin;

  @override
  State<PlaceMap> createState() => _PlaceMapState();
}

class _PlaceMapState extends State<PlaceMap> {
  final _map = MapController();

  /// Where the pin is while it is dragged.
  LatLng? _dragged;

  static LatLng _at(Point p) => LatLng(p.lat, p.lng);
  static Point _point(LatLng l) => (lat: l.latitude, lng: l.longitude);

  @override
  void didUpdateWidget(PlaceMap old) {
    super.didUpdateWidget(old);
    if (widget.view != old.view) _map.move(_at(widget.view.at), widget.view.zoom);
  }

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  void _press(LatLng at) {
    widget.onPin(_point(at));
    // From far away nobody can point at a house: go closer, to drag the pin to the right spot.
    if (_map.camera.zoom < 14) _map.move(at, 16);
  }

  void _zoom(double by) => _map.move(_map.camera.center, (_map.camera.zoom + by).clamp(6, 19));

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final pin = _dragged ?? (widget.pin == null ? null : _at(widget.pin!));
    return Semantics(
      label: 'Map',
      container: true,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: SizedBox(
          height: context.isWide ? 288 : 240,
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
                onTap: (_, at) => _press(at),
              ),
              children: [
                TileLayer(urlTemplate: widget.tiles, userAgentPackageName: 'bd.tulio.app', maxZoom: 19),
                if (pin != null)
                  MarkerLayer(markers: [
                    Marker(
                      point: pin,
                      width: 34,
                      height: 42,
                      alignment: Alignment.topCenter,
                      child: Builder(
                        builder: (context) => RawGestureDetector(
                          gestures: {
                            _PinDrag: GestureRecognizerFactoryWithHandlers<_PinDrag>(
                              _PinDrag.new,
                              (drag) => drag
                                ..onUpdate = (d) {
                                  final camera = MapCamera.of(context);
                                  setState(() => _dragged = camera.screenOffsetToLatLng(camera.latLngToScreenOffset(_dragged ?? pin) + d.delta));
                                }
                                ..onEnd = (_) {
                                  final to = _dragged;
                                  if (to != null) widget.onPin(_point(to));
                                  setState(() => _dragged = null);
                                },
                            ),
                          },
                          child: Semantics(label: 'Your pin', image: true, child: CustomPaint(size: const Size(34, 42), painter: _Pin(c.main))),
                        ),
                      ),
                    ),
                  ]),
              ],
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

/// Has the finger from the moment it touches the pin: the map under it would win the drag otherwise.
class _PinDrag extends PanGestureRecognizer {
  @override
  void addAllowedPointer(PointerDownEvent event) {
    super.addAllowedPointer(event);
    resolve(GestureDisposition.accepted);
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
