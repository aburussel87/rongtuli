import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/push/push.dart';
import '../../core/session.dart';
import '../keys/my_keys.dart';

/// Signs out here: the device stops getting the member's notifications first, while it still may ask for that.
Future<void> logOut(WidgetRef ref) async {
  final session = ref.read(sessionProvider.notifier);
  await ref.read(pushProvider.notifier).forget();
  await session.logOut();
  // The next person on this device must not find them.
  await const KeyStore().forget();
}
