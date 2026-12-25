import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';

typedef Account = ({String username, String email, DateTime createdAt, DateTime? adultConfirmedAt});

final accountProvider = FutureProvider.autoDispose<Account>((ref) async {
  final j = await ref.fetch<Json>('/me/profile');
  return (username: j['username'] as String, email: j['email'] as String, createdAt: dateOf(j['createdAt'])!, adultConfirmedAt: dateOf(j['adultConfirmedAt']));
});
