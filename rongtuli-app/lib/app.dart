import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'core/live/activity.dart';
import 'core/live/live.dart';
import 'core/push/push_taps.dart';
import 'core/theme/screen.dart';
import 'core/theme/theme.dart';
import 'features/messages/data/live_chat.dart';
import 'layout/nav_links.dart';
import 'routes.dart';
import 'widgets/logo/opening.dart';
import 'widgets/ui/toast.dart';

class TulioApp extends ConsumerWidget {
  const TulioApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    // Keeps the live connection open for as long as the app is.
    ref.listen(liveProvider, (_, _) {});
    ref.listen(liveChatProvider, (_, _) {});
    void open(String path) => isTop(path) ? router.go(path) : router.push(path);
    return MaterialApp.router(
      title: 'Tulio',
      debugShowCheckedModeBanner: false,
      theme: themeOf(ref.watch(lookProvider)),
      routerConfig: router,
      builder: (_, child) => ScreenScale(
        child: ActivityReporter(
          child: PushTaps(
            open: open,
            child: Overlay.wrap(child: Stack(children: [Positioned.fill(child: child!), Material(type: MaterialType.transparency, child: Stack(children: [ToastLayer(open: open)])), const Positioned.fill(child: Opening())])),
          ),
        ),
      ),
    );
  }
}
