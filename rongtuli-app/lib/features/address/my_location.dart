import 'dart:async';

import 'package:geolocator/geolocator.dart';

import 'data.dart';

bool _inBangladesh(Point p) => p.lat >= 20.3 && p.lat <= 26.8 && p.lng >= 87.9 && p.lng <= 92.8;

/// Where this device is. It asks first. The error says what to do instead.
Future<Point> myLocation() async {
  const blocked = FormatException('Location is blocked. Allow it in your settings, or move the map yourself.');
  const lost = FormatException('Your location wasn’t found. Move the map to the address.');
  if (!await Geolocator.isLocationServiceEnabled()) throw const FormatException('Location is off on this device. Turn it on, or move the map yourself.');
  var allowed = await Geolocator.checkPermission();
  if (allowed == LocationPermission.denied) allowed = await Geolocator.requestPermission();
  if (allowed == LocationPermission.denied || allowed == LocationPermission.deniedForever) throw blocked;
  final Position found;
  try {
    found = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)));
  } on PermissionDeniedException {
    throw blocked;
  } catch (_) {
    throw lost;
  }
  final at = (lat: found.latitude, lng: found.longitude);
  return _inBangladesh(at) ? at : throw const FormatException('Your location seems to be outside Bangladesh. Move the map to the address.');
}
