import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/vault/account_keys.dart';
import '../../core/vault/bytes.dart';

/// A member's account keys on this device, in the phone's own safe (Keychain or Keystore).
class KeyStore {
  const KeyStore();
  static const _name = 'account-keys', _safe = FlutterSecureStorage();

  Future<AccountKeys?> load(String userId) async {
    try {
      final parts = (await _safe.read(key: _name))?.split('.');
      return parts == null || parts.length != 3 || parts[0] != userId ? null : await AccountKeys.from(userId, unb64(parts[1]), unb64(parts[2]));
    } catch (_) {
      // A restored backup can't be opened on a new phone: the recovery key brings them back.
      return null;
    }
  }

  Future<void> save(AccountKeys k) => _safe.write(key: _name, value: '${k.userId}.${b64(k.x)}.${b64(k.ed)}');
  Future<void> forget() async {
    try {
      await _safe.delete(key: _name);
    } catch (_) {
      // Nothing there.
    }
  }
}

/// What the API has: the public keys and the locked backup.
class ServerKeys {
  ServerKeys.fromJson(Json j)
      : publicX = j['publicX'] as String,
        publicEd = j['publicEd'] as String,
        backup = j['backup'] as String,
        number = j['number'] as int;
  final String publicX, publicEd, backup;
  final int number;
}

/// `server` null: never set up. `keys` null: set up, but not on this device. Both: this device can open and sign.
typedef MyKeys = ({ServerKeys? server, AccountKeys? keys});

final myKeysProvider = FutureProvider.autoDispose<MyKeys>((ref) async {
  final j = await ref.fetch<Json>('/me/keys', topics: ['ownership']);
  final server = maybe(j['keys'], ServerKeys.fromJson);
  final me = ref.read(memberIdProvider);
  if (server == null || me == null) return (server: server, keys: null);
  final keys = await const KeyStore().load(me);
  // Keys that were replaced from another device are no use any more.
  final current = keys != null && b64(keys.publicX) == server.publicX && b64(keys.publicEd) == server.publicEd;
  return (server: server, keys: current ? keys : null);
});
