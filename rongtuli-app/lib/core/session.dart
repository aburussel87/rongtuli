import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api/api_error.dart';
import 'data/json.dart';
import 'providers.dart';

/// The signed-in member.
class Me {
  Me.fromJson(Json j)
      : id = j['id'] as String,
        username = j['username'] as String,
        displayName = j['displayName'] as String,
        email = j['email'] as String,
        adultConfirmed = j['adultConfirmed'] as bool? ?? false,
        avatarUrl = j['avatarUrl'] as String?,
        commissionsOpen = j['commissionsOpen'] as bool? ?? false,
        canChangeUsername = j['canChangeUsername'] as bool? ?? false;

  final String id, username, displayName, email;
  final bool adultConfirmed, commissionsOpen;
  final String? avatarUrl;

  /// True for a few days after joining.
  final bool canChangeUsername;
}

/// Who is signed in: a member, or null.
class Session extends AsyncNotifier<Me?> {
  @override
  Future<Me?> build() async {
    try {
      return Me.fromJson(await ref.watch(apiProvider).get<Json>('/auth/me'));
    } on ApiError catch (e) {
      if (e.status != 401) rethrow;
      await ref.read(tokensProvider).save(null);
      return null;
    }
  }

  /// Asks again, keeping the old answer on screen meanwhile.
  Future<void> refresh() async {
    ref.invalidateSelf();
    await future;
  }

  Future<void> logOut() async {
    try {
      await ref.read(apiProvider).post<Object?>('/auth/logout');
    } on ApiError catch (e) {
      // Without internet this phone must still forget its session.
      if (e.status != 0 && e.status != 401) rethrow;
    }
    await ref.read(tokensProvider).save(null);
    state = const AsyncData(null);
  }
}

final sessionProvider = AsyncNotifierProvider<Session, Me?>(Session.new);

final meProvider = Provider<Me?>((ref) => ref.watch(sessionProvider).value);
final memberIdProvider = Provider<String?>((ref) => ref.watch(meProvider)?.id);
