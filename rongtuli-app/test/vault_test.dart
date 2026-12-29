import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/core/vault/account_keys.dart';
import 'package:tulio/core/vault/box.dart';
import 'package:tulio/core/vault/bytes.dart';
import 'package:tulio/core/vault/locked_file.dart';
import 'package:tulio/core/vault/original.dart';
import 'package:tulio/core/vault/written_key.dart';

typedef _J = Map<String, dynamic>;

Uint8List _pattern(int length) => Uint8List.fromList([for (var i = 0; i < length; i++) (i * 31 + 7) % 256]);
final _cantOpen = throwsA(isA<CantOpen>());

/// Opens everything in one set of examples, whoever made it.
Future<void> _opens(_J v) async {
  final recovery = (await readKey(KeyKind.recovery, v['recoveryKey'] as String))!;
  final keys = await openBackup(v['userId'] as String, recovery, unb64(v['backup'] as String), v['publicX'] as String, v['publicEd'] as String);
  expect(await safetyCode(v['publicX'] as String, v['publicEd'] as String), v['safetyCode']);
  expect(await verify(keys.publicEd, ['tulio/1/keys', keys.userId, b64(keys.publicX), b64(keys.publicEd), hex(await sha256(unb64(v['backup'] as String)))], unb64(v['keysSignature'] as String)), isTrue);
  final o = LockedOriginal.fromJson(v['original'] as _J);
  final (artworkKey, file) = (await artworkKeyFor(keys, o), unb64(v['file'] as String));
  expect(await writeKey(KeyKind.artwork, artworkKey), v['artworkKey']);
  expect(hex(await sha256(await proofOf(artworkKey, o.id))), v['proofHash']);
  final opened = await openOriginal(await fileKeyOf(artworkKey, o), o, file);
  expect(opened.bytes, _pattern(3000));
  expect(opened.facts.name, 'ছবি “final”.png');
  final lines = ['tulio/1/create', o.id, v['artworkId'] as String, keys.userId, hex(await sha256(file)), v['proofHash'] as String, hex(await sha256(unb64(o.about)))];
  expect(await verify(keys.publicEd, lines, unb64(v['createSignature'] as String)), isTrue);
  expect(await verify(keys.publicEd, [...lines]..[2] = keys.userId, unb64(v['createSignature'] as String)), isFalse);
}

/// Examples for the website to open. `VECTORS=write flutter test test/vault_test.dart` makes new ones.
Future<_J> _make() async {
  const user = '6a1f0f5e-3f0c-4b8e-9d2a-5a4f1c2b3d4e', artwork = '0b9d6c1e-7a52-4c55-8f7e-2d3c4b5a6978';
  final (keys, recovery) = (await AccountKeys.create(user), newWrittenKey());
  final backup = await keys.backup(recovery);
  final made = await lockOriginal(keys, artwork, name: 'ছবি “final”.png', type: 'image/png', bytes: _pattern(3000));
  final o = made.locked;
  return {
    'userId': user,
    'artworkId': artwork,
    'publicX': b64(keys.publicX),
    'publicEd': b64(keys.publicEd),
    'safetyCode': await safetyCode(b64(keys.publicX), b64(keys.publicEd)),
    'recoveryKey': await writeKey(KeyKind.recovery, recovery),
    'backup': b64(backup),
    'keysSignature': await keys.signKeys(backup),
    'artworkKey': made.artworkKey,
    'original': {'id': o.id, 'lock': o.lock, 'about': o.about, 'envelope': o.envelope},
    'proofHash': made.proofHash,
    'createSignature': made.signature,
    'file': b64(made.file),
  };
}

void main() {
  final store = File('../crypto/vectors.json');

  test('makes examples for the website', () async {
    final all = store.existsSync() ? jsonDecode(store.readAsStringSync()) as _J : <String, dynamic>{};
    store.writeAsStringSync('${const JsonEncoder.withIndent('  ').convert({...all, 'app': await _make()})}\n');
  }, skip: Platform.environment['VECTORS'] != 'write');

  test('opens what the website locked', () async => _opens((jsonDecode(store.readAsStringSync()) as _J)['website'] as _J));
  test('opens what the app locked', () async => _opens(await _make()));

  test('written keys: spelling is forgiving, mistakes are not', () async {
    final key = newWrittenKey();
    final written = await writeKey(KeyKind.artwork, key);
    expect(written, matches(RegExp(r'^TA(-[0-9A-HJKMNP-TV-Z]{4}){9}$')));
    expect(await readKey(KeyKind.artwork, ' ${written.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l')} '), key);
    expect(await readKey(KeyKind.artwork, written.substring(3)), key);
    expect(await readKey(KeyKind.recovery, written), isNull);
    for (var i = 3; i < written.length; i++) {
      if (written[i] == '-') continue;
      final wrong = written.replaceRange(i, i + 1, written[i] == '7' ? '8' : '7');
      expect(await readKey(KeyKind.artwork, wrong), isNull, reason: 'letter $i');
    }
  });

  test('files of every size, in chunks', () async {
    final key = randomBytes(32);
    for (final size in [1, 99, 100, 101, 200, 250]) {
      expect(await openFile(await lockFile(_pattern(size), key, 'id', chunk: 100), key, 'id'), _pattern(size), reason: '$size');
    }
    await expectLater(lockFile(Uint8List(0), key, 'id'), _cantOpen);
  });

  test('a changed file does not open', () async {
    final key = randomBytes(32);
    final locked = await lockFile(_pattern(250), key, 'id', chunk: 100);
    for (final at in [0, 8, 9, 20, 25, 28, 143, 144, 200, locked.length - 1]) {
      await expectLater(openFile(Uint8List.fromList(locked)..[at] ^= 1, key, 'id'), _cantOpen, reason: 'byte $at');
    }
    final (head, part) = (28, 116);
    final swapped = joined([locked.sublist(0, head), locked.sublist(head + part, head + 2 * part), locked.sublist(head, head + part), locked.sublist(head + 2 * part)]);
    await expectLater(openFile(swapped, key, 'id'), _cantOpen);
    await expectLater(openFile(locked.sublist(0, head + 2 * part), key, 'id'), _cantOpen);
    await expectLater(openFile(joined([locked, [0]]), key, 'id'), _cantOpen);
    await expectLater(openFile(locked, key, 'other'), _cantOpen);
    await expectLater(openFile(locked, randomBytes(32), 'id'), _cantOpen);
  });

  test('only the right person opens an envelope', () async {
    final (anna, ben) = (await AccountKeys.create('anna'), await AccountKeys.create('ben'));
    final sealed = await seal(anna.publicX, [1, 2, 3], 'x');
    expect(await unseal(anna.x, sealed, 'x'), [1, 2, 3]);
    await expectLater(unseal(ben.x, sealed, 'x'), _cantOpen);
    await expectLater(unseal(anna.x, sealed, 'y'), _cantOpen);
    await expectLater(seal(Uint8List(32), [1], 'x'), _cantOpen);
    await expectLater(openBackup('anna', newWrittenKey(), await anna.backup(newWrittenKey()), b64(anna.publicX), b64(anna.publicEd)), _cantOpen);
  });
}
