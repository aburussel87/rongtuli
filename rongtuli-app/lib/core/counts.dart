import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'data/json.dart';
import 'providers.dart';
import 'session.dart';

typedef Counts = ({int notifications, int messages, int cart});

/// Unread notifications, unread messages and cart size, for the badges.
final countsProvider = FutureProvider<Counts>((ref) async {
  if (ref.watch(memberIdProvider) == null) return (notifications: 0, messages: 0, cart: 0);
  final j = await ref.fetch<Json>('/notifications/counts', topics: const ['notifications', 'messages', 'cart']);
  return (notifications: j['notifications'] as int, messages: j['messages'] as int, cart: j['cart'] as int);
});
