import 'package:shared_preferences/shared_preferences.dart';

const _key = 'printed-receipts';

/// Whether this device has printed the receipt before. The printer runs only the first time.
Future<bool> wasPrinted(String id) async => (await SharedPreferences.getInstance()).getStringList(_key)?.contains(id) ?? false;

Future<void> markPrinted(String id) async {
  final store = await SharedPreferences.getInstance();
  final before = store.getStringList(_key) ?? const [];
  await store.setStringList(_key, [id, ...before.where((x) => x != id).take(299)]);
}
