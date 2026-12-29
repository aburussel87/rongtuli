import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/core/vault/account_keys.dart';
import 'package:tulio/core/vault/box.dart';
import 'package:tulio/core/vault/bytes.dart';
import 'package:tulio/core/vault/original.dart';
import 'package:tulio/core/vault/transfer.dart';
import 'package:tulio/core/vault/written_key.dart';

typedef _J = Map<String, dynamic>;
const _artwork = '0b9d6c1e-7a52-4c55-8f7e-2d3c4b5a6978', _order = '3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
final _plain = text('A painting of the river');
final _cantOpen = throwsA(isA<CantOpen>());

Future<String> _link(_J r) async => hex(await sha256(text('${r['statement']}\n${r['signature'] ?? ''}')));
TransferFacts _facts(_J v, [List<_J>? records]) =>
    (originalId: v['originalId'] as String, artworkId: v['artworkId'] as String, orderId: v['orderId'] as String, records: [for (final r in records ?? (v['records'] as List).cast<_J>()) recordFrom(r)]);

Future<_J> _offer(AccountKeys seller, AccountKeys buyer, _J v, Uint8List fileKey, String about) async {
  final made = await handOver(seller, _facts(v), fileKey, buyerId: buyer.userId, buyerX: b64(buyer.publicX));
  final now = await checkHistory(v['originalId'] as String, _artwork, _facts(v).records);
  final statement = ['tulio/1/transfer', v['originalId'], '${now.number + 1}', now.link, seller.userId, buyer.userId, made['toX'], _order, now.fileHash, hex(await sha256(unb64(made['sealed'] as String)))].join('\n');
  return {'about': about, 'sealed': made['sealed'], 'statement': statement, 'signature': made['signature'], 'signerEd': b64(seller.publicEd)};
}

Future<_J> _record(int number, _J offer, AccountKeys buyer, _J accept, String id) async => {
  'number': number,
  'event': 'TRANSFERRED',
  'statement': offer['statement'],
  'signature': offer['signature'],
  'signerEd': offer['signerEd'],
  'acceptStatement': ['tulio/1/accept', id, '$number', await _link(offer), buyer.userId, accept['proofHash']].join('\n'),
  'acceptSignature': accept['signature'],
  'acceptEd': b64(buyer.publicEd),
};

/// A sale and an offer to the next buyer, for the other side to open.
Future<_J> _make() async {
  final [artist, first, second] = [for (var i = 0; i < 3; i++) await AccountKeys.create(newId())];
  final made = await lockOriginal(artist, _artwork, name: 'river.txt', type: 'text/plain', bytes: _plain);
  final o = made.locked;
  final fileKey = await fileKeyOf(await artworkKeyFor(artist, o), o);
  final created = ['tulio/1/create', o.id, _artwork, artist.userId, hex(await sha256(made.file)), made.proofHash, hex(await sha256(unb64(o.about)))].join('\n');
  final v = <String, dynamic>{
    'buyer': {'userId': second.userId, 'x': b64(second.x), 'ed': b64(second.ed)},
    'originalId': o.id,
    'artworkId': _artwork,
    'orderId': _order,
    'records': <_J>[
      {'number': 1, 'event': 'CREATED', 'statement': created, 'signature': made.signature, 'signerEd': b64(artist.publicEd), 'acceptStatement': null, 'acceptSignature': null, 'acceptEd': null},
    ],
  };
  final offer = await _offer(artist, first, v, fileKey, o.about);
  final taken = await takeOver(first, _facts(v), offerFrom(offer), fileKey);
  v['records'] = <_J>[...(v['records'] as List).cast<_J>(), await _record(2, offer, first, taken.accept, o.id)];
  return {
    ...v,
    'offer': await _offer(first, second, v, fileKey, o.about),
    'shared': await sealForViewer(fileKey, o.id, viewerId: second.userId, viewerX: b64(second.publicX)),
    'file': b64(made.file),
  };
}

Future<AccountKeys> _buyer(_J v) {
  final b = v['buyer'] as _J;
  return AccountKeys.from(b['userId'] as String, unb64(b['x'] as String), unb64(b['ed'] as String));
}

Future<void> _opens(_J v) async {
  final (buyer, id, file) = (await _buyer(v), v['originalId'] as String, unb64(v['file'] as String));
  final (facts, offer) = (_facts(v), offerFrom(v['offer'] as _J));
  final opened = await openOffer(buyer, facts, offer, file);
  expect(opened.bytes, _plain);
  final shared = await openShared(buyer, id: id, about: offer.about, sealed: v['shared'] as String, locked: file);
  expect(shared.facts.name, 'river.txt');
  final taken = await takeOver(buyer, facts, offer, opened.fileKey);
  final mine = LockedOriginal(id: id, lock: taken.accept['lock'] as String, about: offer.about, envelope: taken.accept['envelope'] as String);
  final key = await artworkKeyFor(buyer, mine);
  expect(await writeKey(KeyKind.artwork, key), taken.artworkKey);
  expect(hex(await sha256(await proofOf(key, id))), taken.accept['proofHash']);
  expect(await fileKeyOf(key, mine), opened.fileKey);
  final records = [...(v['records'] as List).cast<_J>(), await _record(3, v['offer'] as _J, buyer, taken.accept, id)];
  expect((await checkHistory(id, _artwork, _facts(v, records).records)).owner, buyer.userId);
}

void main() {
  final store = File('../crypto/transfers.json');
  _J read() => store.existsSync() ? jsonDecode(store.readAsStringSync()) as _J : {};

  test('makes examples for the website', () async {
    store.writeAsStringSync('${const JsonEncoder.withIndent('  ').convert({...read(), 'app': await _make()})}\n');
  }, skip: Platform.environment['VECTORS'] != 'write');

  test('takes over what the website handed over', () => _opens(read()['website'] as _J));
  test('takes over what the app handed over', () async => _opens(await _make()));

  test('a history or an offer that was changed is refused', () async {
    final v = await _make();
    final (buyer, file) = (await _buyer(v), unb64(v['file'] as String));
    final [one, two] = (v['records'] as List).cast<_J>();
    final offer = v['offer'] as _J;
    Future<void> bad(List<_J> records, [_J change = const {}, Uint8List? f]) => expectLater(openOffer(buyer, _facts(v, records), offerFrom({...offer, ...change}), f ?? file), _cantOpen);
    await bad([]);
    await bad([one]);
    await bad([two]);
    await bad([one, two, two]);
    await bad([one, {...two, 'acceptSignature': null}]);
    await bad([one, {...two, 'signature': one['signature']}]);
    await bad([one, {...two, 'signerEd': two['acceptEd']}]);
    await bad([one, two], {'sealed': b64(randomBytes(93))});
    await bad([one, two], {'signerEd': b64(buyer.publicEd)});
    await bad([one, two], {'about': b64(randomBytes(80))});
    await bad([one, two], {}, Uint8List.fromList(file)..[file.length - 1] ^= 1);
  });

  test('a refund only ever goes back to the seller', () async {
    final v = await _make();
    final (id, records) = (v['originalId'] as String, (v['records'] as List).cast<_J>());
    final now = await checkHistory(id, _artwork, _facts(v).records);
    _J back(String to) => {'event': 'RETURNED', 'statement': ['tulio/1/return', id, '${now.number + 1}', now.link, now.owner, to, _order].join('\n')};
    final artist = (records.first['statement'] as String).split('\n')[3];
    expect((await checkHistory(id, _artwork, _facts(v, [...records, back(artist)]).records)).owner, artist);
    await expectLater(checkHistory(id, _artwork, _facts(v, [...records, back((v['buyer'] as _J)['userId'] as String)]).records), _cantOpen);
  });
}
