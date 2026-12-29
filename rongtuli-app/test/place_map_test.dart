import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart' show LatLng;
import 'package:material_ui/material_ui.dart';
import 'package:tulio/core/theme/look.dart';
import 'package:tulio/core/theme/theme.dart';
import 'package:tulio/features/address/data.dart';
import 'package:tulio/features/address/place_map.dart';

/// Pressing and dragging in the address dialog, which scrolls itself.
void main() {
  Point? pin;
  late ScrollController scroll;

  Future<void> show(WidgetTester tester, {required double zoom}) async {
    pin = null;
    scroll = ScrollController();
    addTearDown(scroll.dispose);
    await tester.pumpWidget(MaterialApp(
      theme: themeOf(Look.standard()),
      home: Scaffold(
        body: StatefulBuilder(
          builder: (context, set) => SingleChildScrollView(
            controller: scroll,
            child: Column(children: [
              const SizedBox(height: 100),
              PlaceMap(tiles: 'https://tiles.test/{z}/{x}/{y}.png', view: (at: (lat: 23.804, lng: 90.365), zoom: zoom), pin: pin, onPin: (p) => set(() => pin = p)),
              const SizedBox(height: 2000),
            ]),
          ),
        ),
      ),
    ));
    await tester.pump();
  }

  MapCamera camera(WidgetTester tester) => MapCamera.of(tester.element(find.byType(TileLayer)));
  Offset pinOnScreen(WidgetTester tester) => tester.getTopLeft(find.byType(FlutterMap)) + camera(tester).latLngToScreenOffset(LatLng(pin!.lat, pin!.lng));

  testWidgets('the pin goes where the map is pressed, and can be dragged', (tester) async {
    await show(tester, zoom: 15);
    final spot = tester.getCenter(find.byType(FlutterMap)) + const Offset(-80, 50);
    await tester.tapAt(spot);
    await tester.pump(const Duration(seconds: 1));
    expect((pinOnScreen(tester) - spot).distance, lessThan(1));

    final before = camera(tester).center;
    await tester.timedDragFrom(spot - const Offset(0, 20), const Offset(90, -60), const Duration(milliseconds: 400));
    await tester.pump(const Duration(seconds: 1));
    final moved = pinOnScreen(tester) - spot;
    expect((moved.dx > 40, moved.dy < -25), (true, true), reason: '$moved');
    expect((camera(tester).latLngToScreenOffset(before) - const Offset(400, 144)).distance, lessThan(1), reason: 'the map stays');
  });

  testWidgets('from far away it goes closer', (tester) async {
    await show(tester, zoom: 8);
    await tester.tapAt(tester.getCenter(find.byType(FlutterMap)) + const Offset(30, 30));
    await tester.pump(const Duration(seconds: 1));
    expect(camera(tester).zoom, 16);
    expect((pinOnScreen(tester) - tester.getCenter(find.byType(FlutterMap))).distance, lessThan(1));
  });

  testWidgets('dragging the map moves the map, not the dialog around it', (tester) async {
    await show(tester, zoom: 15);
    final before = camera(tester).center;
    await tester.timedDragFrom(tester.getCenter(find.byType(FlutterMap)), const Offset(0, -80), const Duration(milliseconds: 400));
    await tester.pump(const Duration(seconds: 1));
    expect(camera(tester).center.latitude, lessThan(before.latitude));
    expect(scroll.offset, 0);
  });
}
