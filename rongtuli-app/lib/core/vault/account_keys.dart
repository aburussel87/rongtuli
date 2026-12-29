import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';

import 'box.dart';
import 'bytes.dart';

final _ed = Ed25519();

/// A member's own keys. They never leave the device unlocked.
class AccountKeys {
  const AccountKeys._(this.userId, this.x, this.ed, this.publicX, this.publicEd);
  final String userId;
  final Uint8List x, ed, publicX, publicEd;

  static Future<AccountKeys> from(String userId, List<int> x, List<int> ed) async {
    final signing = await (await _ed.newKeyPairFromSeed(ed)).extractPublicKey();
    return AccountKeys._(userId, Uint8List.fromList(x), Uint8List.fromList(ed), await publicOf(x), Uint8List.fromList(signing.bytes));
  }

  static Future<AccountKeys> create(String userId) => from(userId, randomBytes(32), randomBytes(32));

  /// Signs the lines of a statement.
  Future<String> sign(List<String> lines) async => b64((await _ed.sign(text(lines.join('\n')), keyPair: await _ed.newKeyPairFromSeed(ed))).bytes);

  Future<Uint8List> backup(Uint8List recovery) async => box(await _backupKey(recovery, userId), joined([x, ed]), _about(userId, b64(publicX), b64(publicEd)));

  Future<String> signKeys(Uint8List backup) async => sign(['tulio/1/keys', userId, b64(publicX), b64(publicEd), hex(await sha256(backup))]);
  Future<String> signRecovery(int number, Uint8List backup) async => sign(['tulio/1/recovery', userId, '$number', hex(await sha256(backup))]);
}

String _about(String userId, String publicX, String publicEd) => 'tulio/1/backup|$userId|$publicX|$publicEd';
Future<Uint8List> _backupKey(Uint8List recovery, String userId) => hkdf(recovery, text(userId), 'tulio/1/backup');

/// `publicX` and `publicEd` as the API gives them: the backup only opens when it belongs to them.
Future<AccountKeys> openBackup(String userId, Uint8List recovery, Uint8List backup, String publicX, String publicEd) async {
  final seeds = await unbox(await _backupKey(recovery, userId), backup, _about(userId, publicX, publicEd));
  if (seeds.length != 64) throw const CantOpen();
  final keys = await AccountKeys.from(userId, seeds.sublist(0, 32), seeds.sublist(32));
  if (b64(keys.publicX) != publicX || b64(keys.publicEd) != publicEd) throw const CantOpen();
  return keys;
}

Future<bool> verify(List<int> publicEd, List<String> lines, List<int> signature) =>
    _ed.verify(text(lines.join('\n')), signature: Signature(signature, publicKey: SimplePublicKey(publicEd, type: KeyPairType.ed25519)));

/// What two people compare to be sure they have each other's real keys.
Future<String> safetyCode(String publicX, String publicEd) async {
  final h = hex((await sha256(text('tulio/1/safety|$publicX|$publicEd'))).sublist(0, 10));
  return [for (var i = 0; i < h.length; i += 4) h.substring(i, i + 4)].join(' ');
}
