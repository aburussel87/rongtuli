import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_web_plugins/url_strategy.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'core/api/token_store.dart';
import 'core/providers.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Real addresses in a browser, with the part of the page after "#", for pages on top of others too.
  setUrlStrategy(PathUrlStrategy(BrowserPlatformLocation(), true));
  GoRouter.optionURLReflectsImperativeAPIs = true;
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  final tokens = TokenStore();
  final (prefs, _) = await (SharedPreferences.getInstance(), tokens.load()).wait;
  runApp(ProviderScope(
    // A failed page says so and offers another try, instead of trying quietly by itself.
    retry: (_, _) => null,
    overrides: [tokensProvider.overrideWithValue(tokens), prefsProvider.overrideWithValue(prefs)],
    child: const TulioApp(),
  ));
}
