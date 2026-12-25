import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/push/push.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/ui/ui.dart';

/// What every "Notify me" button does: asks, or shows how to allow it again.
Future<void> turnOnPush(BuildContext context, WidgetRef ref) async {
  final toasts = ref.read(toastsProvider.notifier);
  try {
    final next = await ref.read(pushProvider.notifier).enable();
    if (next == PushState.on) {
      toasts.good('Notifications are on for this device');
    } else if (next == PushState.blocked && context.mounted) {
      await showModal<void>(context, title: 'Notifications are blocked', builder: (_) => const BlockedSteps());
    } else {
      toasts.show('Notifications weren’t allowed. Press the button again and choose Allow.');
    }
  } catch (e) {
    toasts.show('Notifications could not be turned on: $e', tone: ToastTone.bad);
  }
}

class BlockedSteps extends StatelessWidget {
  const BlockedSteps({super.key});

  @override
  Widget build(BuildContext context) {
    final steps = kIsWeb
        ? 'Notifications are blocked for this site, so the browser won’t ask again. Press the icon left of the address, open Site settings → Notifications, choose Allow, then reload this page.'
        : defaultTargetPlatform == TargetPlatform.iOS
            ? 'Notifications are off for Tulio. Open Settings → Notifications → Tulio and turn on Allow Notifications, then come back here.'
            : 'Notifications are off for Tulio. Open Settings → Apps → Tulio → Notifications and turn them on, then come back here.';
    return Text(steps, style: context.text(14, colour: context.c.ink2));
  }
}
