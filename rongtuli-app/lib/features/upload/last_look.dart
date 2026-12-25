import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../../core/data/json.dart';
import '../artworks/picture_look.dart';

const _key = 'pictureLook';

/// The picture settings of the last upload on this device, for the next one to start with.
PictureLook? lastLook(SharedPreferences prefs) {
  try {
    final look = PictureLook.fromJson(jsonDecode(prefs.getString(_key)!) as Json);
    return look.validSize ? look.copyWith(asIs: false) : null;
  } catch (_) {
    // None yet, or from an older version.
    return null;
  }
}

Future<void> rememberLook(SharedPreferences prefs, PictureLook look) => prefs.setString(_key, jsonEncode(look.toJson()));
