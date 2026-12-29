import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tulio/core/theme/look.dart';
import 'package:tulio/core/theme/theme.dart';
import 'package:tulio/features/address/place_map.dart';

/// Moving the map under the pin, in a dialog that scrolls itself.
void main() {
  late List<MapView?> told;
  late ScrollController scroll;
  late void Function(MapView) goTo;

  Future<void> show(WidgetTester tester) async {
    told = [];
    scroll = ScrollController();
    addTearDown(scroll.dispose);
    MapView view = (at: (lat: 23.804, lng: 90.365), zoom: 15);
    await tester.pumpWidget(MaterialApp(
      theme: themeOf(Look.standard()),
      home: Scaffold(
        body: StatefulBuilder(builder: (context, set) {
          goTo = (v) => set(() => view = v);
          return SingleChildScrollView(
            controller: scroll,
            child: Column(children: [
              const SizedBox(height: 100),
              PlaceMap(tiles: 'https://tiles.test/{z}/{x}/{y}.png', view: view, onView: told.add, height: 300),
              const SizedBox(height: 2000),
            ]),
          );
        }),
      ),
    ));
    await tester.pump(const Duration(seconds: 1));
  }

  MapCamera camera(WidgetTester tester) => MapCamera.of(tester.element(find.byType(TileLayer)));
  void settledInTheMiddle(WidgetTester tester) {
    final centre = camera(tester).center;
    expect(told.last!.at, (lat: centre.latitude, lng: centre.longitude));
  }

  testWidgets('dragging moves the map under the pin, not the dialog around it', (tester) async {
    await show(tester);
    settledInTheMiddle(tester);
    final before = camera(tester).center;
    told.clear();
    await tester.timedDragFrom(tester.getCenter(find.byType(FlutterMap)), const Offset(0, -80), const Duration(milliseconds: 400));
    await tester.pump(const Duration(seconds: 2));
    await tester.pump(const Duration(seconds: 1));
    expect(told.first, isNull);
    expect(told.last!.at.lat, lessThan(before.latitude));
    settledInTheMiddle(tester);
    expect(scroll.offset, 0);
  });

  testWidgets('a pressed spot comes under the pin', (tester) async {
    await show(tester);
    final spot = camera(tester).screenOffsetToLatLng(camera(tester).nonRotatedSize.center(Offset.zero) + const Offset(-80, 50));
    await tester.tapAt(tester.getCenter(find.byType(FlutterMap)) + const Offset(-80, 50));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    expect(told.last!.at.lat, closeTo(spot.latitude, 1e-5));
    expect(told.last!.at.lng, closeTo(spot.longitude, 1e-5));
  });

  testWidgets('goes where a search result is', (tester) async {
    await show(tester);
    goTo((at: (lat: 24.37, lng: 88.6), zoom: 18));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(told.last, (at: (lat: 24.37, lng: 88.6), zoom: 18.0));
  });
}
